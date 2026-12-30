/**
 * PGlite(PostgreSQL 19) WAL 修复，等价于 pg_resetwal。
 * 适用场景：进程被强杀后 checkpoint 记录损坏，报
 * "could not locate a valid checkpoint record" 导致 PGlite 无法启动。
 * 原理参考 electric-sql/pglite PR #994，常数与偏移按 PG19 头文件适配
 * (pg_control.h PG_CONTROL_VERSION=1905, xlog_internal.h XLOG_PAGE_MAGIC=0xD122)。
 * 注意：未 checkpoint 的最近写入会丢失；服务启动自愈前会先确认没有存活进程占用数据目录。
 */
import { existsSync } from "node:fs";
import { mkdir, open, readdir, readFile, unlink } from "node:fs/promises";
import { join } from "node:path";

const PG_CONTROL_FILE_SIZE = 8192;
const PG_CONTROL_VERSION = 1905;
const DB_SHUTDOWNED = 1;
const XLOG_BLCKSZ = 8192;
const MIN_WAL_SEG_SIZE = 1024 * 1024;
const MAX_WAL_SEG_SIZE = 1024 * 1024 * 1024;
const SIZE_OF_XLOG_LONG_PHD = 40;
const SIZE_OF_XLOG_RECORD = 24;
const SIZE_OF_CHECKPOINT = 96;
const XLOG_PAGE_MAGIC = 0xd122;
const XLP_LONG_HEADER = 0x0002;
const XLOG_CHECKPOINT_SHUTDOWN = 0x00;
const XLR_BLOCK_ID_DATA_SHORT = 255;
const RM_XLOG_ID = 0;

// PG19 ControlFileData 布局偏移(见 src/include/catalog/pg_control.h)
const OFF = {
  systemIdentifier: 0,
  pgControlVersion: 8,
  state: 16,
  time: 24,
  checkPoint: 32,
  checkPointCopy: 40,
  checkPointCopyRedo: 40,
  checkPointCopyThisTimeLineID: 48,
  checkPointCopyTime: 112,
  minRecoveryPoint: 144,
  minRecoveryPointTLI: 152,
  backupStartPoint: 160,
  backupEndPoint: 168,
  backupEndRequired: 176,
  xlogBlcksz: 236,
  xlogSegSize: 240,
  crc: 308,
};

const BIGINT_ZERO = BigInt(0);
const BIGINT_ONE = BigInt(1);
const UINT32_RANGE = BigInt(0x100000000);

const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let crc = i;
  for (let j = 0; j < 8; j++) {
    crc = crc & 1 ? (crc >>> 1) ^ 0x82f63b78 : crc >>> 1;
  }
  crcTable[i] = crc >>> 0;
}

function crc32c(chunks: Uint8Array[]): number {
  let crc = 0xffffffff;
  for (const chunk of chunks) {
    for (const byte of chunk) {
      crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function parseWalSegNo(fileName: string, walSegSize: number): bigint | null {
  if (!/^[0-9A-F]{24}$/.test(fileName)) return null;
  const log = BigInt(`0x${fileName.slice(8, 16)}`);
  const seg = BigInt(`0x${fileName.slice(16, 24)}`);
  return log * (UINT32_RANGE / BigInt(walSegSize)) + seg;
}

function xlogFileName(tli: number, segNo: bigint, walSegSize: number): string {
  const segmentsPerXlogId = UINT32_RANGE / BigInt(walSegSize);
  const log = segNo / segmentsPerXlogId;
  const seg = segNo % segmentsPerXlogId;
  return [
    tli.toString(16).toUpperCase().padStart(8, "0"),
    log.toString(16).toUpperCase().padStart(8, "0"),
    seg.toString(16).toUpperCase().padStart(8, "0"),
  ].join("");
}

async function unlinkIfExists(path: string): Promise<void> {
  await unlink(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
}

async function writeFileSynced(path: string, data: Buffer): Promise<void> {
  const file = await open(path, "w");
  try {
    await file.writeFile(data);
    await file.sync();
  } finally {
    await file.close();
  }
}

export async function resetWal(rootDir: string): Promise<string> {
  await unlinkIfExists(join(rootDir, "postmaster.pid"));

  const pgVersion = (
    await readFile(join(rootDir, "PG_VERSION"), "utf8")
  ).trim();
  if (pgVersion !== "19") {
    throw new Error(`Cannot reset WAL for unsupported PG_VERSION ${pgVersion}`);
  }

  const controlPath = join(rootDir, "global", "pg_control");
  const control = Buffer.from(await readFile(controlPath));
  if (control.length !== PG_CONTROL_FILE_SIZE) {
    throw new Error(`Unexpected pg_control size ${control.length}`);
  }
  if (control.readUInt32LE(OFF.pgControlVersion) !== PG_CONTROL_VERSION) {
    throw new Error("Unsupported pg_control version");
  }

  // 写之前先验证现有 CRC，确认偏移布局正确
  const storedCrc = control.readUInt32LE(OFF.crc);
  const actualCrc = crc32c([control.subarray(0, OFF.crc)]);
  if (storedCrc !== actualCrc) {
    throw new Error(
      `pg_control CRC 自检失败 (stored=${storedCrc.toString(16)} actual=${actualCrc.toString(16)})，偏移布局不匹配，已中止`
    );
  }

  const walSegSize = control.readUInt32LE(OFF.xlogSegSize);
  const xlogBlcksz = control.readUInt32LE(OFF.xlogBlcksz);
  if (
    walSegSize < MIN_WAL_SEG_SIZE ||
    walSegSize > MAX_WAL_SEG_SIZE ||
    (walSegSize & (walSegSize - 1)) !== 0 ||
    0x100000000 % walSegSize !== 0
  ) {
    throw new Error(`Unsupported WAL segment size ${walSegSize}`);
  }
  if (xlogBlcksz !== XLOG_BLCKSZ) {
    throw new Error(`Unsupported WAL block size ${xlogBlcksz}`);
  }

  const tli = control.readUInt32LE(OFF.checkPointCopyThisTimeLineID);
  let newSegNo =
    control.readBigUInt64LE(OFF.checkPointCopyRedo) / BigInt(walSegSize);
  const walDir = join(rootDir, "pg_wal");
  await mkdir(join(walDir, "archive_status"), { recursive: true });
  for (const file of await readdir(walDir)) {
    const segNo = parseWalSegNo(file, walSegSize);
    if (segNo !== null && segNo > newSegNo) {
      newSegNo = segNo;
    }
  }
  newSegNo += BIGINT_ONE;

  const redo = newSegNo * BigInt(walSegSize) + BigInt(SIZE_OF_XLOG_LONG_PHD);
  const now = BigInt(Math.floor(Date.now() / 1000));

  control.writeBigUInt64LE(redo, OFF.checkPointCopyRedo);
  control.writeBigUInt64LE(now, OFF.checkPointCopyTime);
  control.writeInt32LE(DB_SHUTDOWNED, OFF.state);
  control.writeBigUInt64LE(now, OFF.time);
  control.writeBigUInt64LE(redo, OFF.checkPoint);
  control.writeBigUInt64LE(BIGINT_ZERO, OFF.minRecoveryPoint);
  control.writeUInt32LE(0, OFF.minRecoveryPointTLI);
  control.writeBigUInt64LE(BIGINT_ZERO, OFF.backupStartPoint);
  control.writeBigUInt64LE(BIGINT_ZERO, OFF.backupEndPoint);
  control.writeUInt8(0, OFF.backupEndRequired);
  control.writeUInt32LE(crc32c([control.subarray(0, OFF.crc)]), OFF.crc);

  for (const file of await readdir(walDir)) {
    if (/^[0-9A-F]{24}(?:\.partial)?$/.test(file)) {
      await unlink(join(walDir, file));
    }
  }
  const archiveStatusDir = join(walDir, "archive_status");
  if (existsSync(archiveStatusDir)) {
    for (const file of await readdir(archiveStatusDir)) {
      if (/^[0-9A-F]{24}(?:\.partial)?\.(?:ready|done)$/.test(file)) {
        await unlink(join(archiveStatusDir, file));
      }
    }
  }
  const walSummaryDir = join(walDir, "summaries");
  if (existsSync(walSummaryDir)) {
    for (const file of await readdir(walSummaryDir)) {
      if (/^[0-9A-F]{40}\.summary$/.test(file)) {
        await unlink(join(walSummaryDir, file));
      }
    }
  }

  const wal = Buffer.alloc(walSegSize);
  wal.writeUInt16LE(XLOG_PAGE_MAGIC, 0);
  wal.writeUInt16LE(XLP_LONG_HEADER, 2);
  wal.writeUInt32LE(tli, 4);
  wal.writeBigUInt64LE(redo - BigInt(SIZE_OF_XLOG_LONG_PHD), 8);
  wal.writeUInt32LE(0, 16);
  wal.writeBigUInt64LE(control.readBigUInt64LE(OFF.systemIdentifier), 24);
  wal.writeUInt32LE(walSegSize, 32);
  wal.writeUInt32LE(XLOG_BLCKSZ, 36);

  const recordOffset = SIZE_OF_XLOG_LONG_PHD;
  const recordTotalLength = SIZE_OF_XLOG_RECORD + 2 + SIZE_OF_CHECKPOINT;
  wal.writeUInt32LE(recordTotalLength, recordOffset);
  wal.writeUInt32LE(0, recordOffset + 4);
  wal.writeBigUInt64LE(BIGINT_ZERO, recordOffset + 8);
  wal.writeUInt8(XLOG_CHECKPOINT_SHUTDOWN, recordOffset + 16);
  wal.writeUInt8(RM_XLOG_ID, recordOffset + 17);
  wal.writeUInt16LE(0, recordOffset + 18);
  wal.writeUInt8(XLR_BLOCK_ID_DATA_SHORT, recordOffset + SIZE_OF_XLOG_RECORD);
  wal.writeUInt8(SIZE_OF_CHECKPOINT, recordOffset + SIZE_OF_XLOG_RECORD + 1);
  control.copy(
    wal,
    recordOffset + SIZE_OF_XLOG_RECORD + 2,
    OFF.checkPointCopy,
    OFF.checkPointCopy + SIZE_OF_CHECKPOINT
  );

  const record = wal.subarray(recordOffset, recordOffset + recordTotalLength);
  const recordCrc = crc32c([
    record.subarray(SIZE_OF_XLOG_RECORD),
    record.subarray(0, 20),
  ]);
  wal.writeUInt32LE(recordCrc, recordOffset + 20);

  const newSegName = xlogFileName(tli, newSegNo, walSegSize);
  await writeFileSynced(join(walDir, newSegName), wal);
  await writeFileSynced(controlPath, control);
  return `WAL 已重置：新段 ${newSegName}，redo LSN 0/${redo
    .toString(16)
    .toUpperCase()}`;
}
