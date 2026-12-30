/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 *
 * Local/self-contained Postgres substitute for the original Supabase backend.
 * Uses DATABASE_URL when set; otherwise PGlite on this machine.
 */
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { resetWal } from "./pgliteResetWal";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
const cache = globalThis as unknown as {
  dbPool?: pg.Pool;
  dbLocal?: Promise<PGlite>;
};

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await cache.dbPool.query(text, params)).rows as T[];
  }

  const building =
    process.env.npm_lifecycle_event === "build" ||
    process.env.NEXT_PHASE === "phase-production-build";
  if (published && !building) {
    throw new Error(
      "DATABASE_URL is not set: declare the database in cursor-app.json and publish again"
    );
  }

  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return (await (await cache.dbLocal).query<T>(text, params)).rows;
}

async function startLocal(): Promise<PGlite> {
  // 测试必须显式指定独立数据目录，防止误删真实本地库的数据
  if (process.env.VITEST && !process.env.PGLITE_DATA_DIR?.trim()) {
    throw new Error(
      "测试环境必须显式设置 PGLITE_DATA_DIR，禁止默认使用真实本地库"
    );
  }
  const dataDir = process.env.PGLITE_DATA_DIR?.trim() || ".pglite";
  const ownerPid = liveOwnerPid(dataDir);
  if (ownerPid !== null) {
    throw new Error(
      `本地数据库正被另一个服务进程占用 (PID ${ownerPid})，请先关闭它（可用 scripts/stop-local.ps1），再启动本进程`
    );
  }
  try {
    return await openLocal(dataDir);
  } catch (error) {
    // 进程被强杀会留下损坏的 WAL checkpoint，修复后重试一次；仍失败则抛原始错误
    await resetWal(dataDir).catch(() => undefined);
    try {
      return await openLocal(dataDir);
    } catch {
      throw error;
    }
  }
}

async function openLocal(dataDir: string): Promise<PGlite> {
  // 本副本自托管，生产同样用持久化目录；内存库会让账号与密钥在重启后全部丢失
  const db = new PGlite(dataDir);
  try {
    await db.exec(
      "create table if not exists schema_migrations (name text primary key)"
    );
    const done = new Set(
      (
        await db.query<{ name: string }>("select name from schema_migrations")
      ).rows.map((r) => r.name)
    );
    const migrationsDir = path.join(process.cwd(), "migrations");
    const files = (await readdir(migrationsDir).catch(() => []))
      .filter((f) => f.endsWith(".sql"))
      .sort();
    for (const file of files.filter((f) => !done.has(f))) {
      const migration = await readFile(path.join(migrationsDir, file), "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [
          file,
        ]);
      });
    }
    claimOwnership(dataDir);
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}

// PGlite 没有进程间锁，用 .owner 文件记录占用者 PID，
// 避免两个服务进程同时打开同一数据目录互相撕坏 WAL
function claimOwnership(dataDir: string): void {
  const ownerFile = path.join(dataDir, ".owner");
  writeFileSync(ownerFile, String(process.pid));
  process.once("exit", () => {
    try {
      if (readFileSync(ownerFile, "utf8").trim() === String(process.pid)) {
        rmSync(ownerFile);
      }
    } catch {
      // 清理失败无碍，下次启动按 PID 是否存活判断
    }
  });
}

function liveOwnerPid(dataDir: string): number | null {
  let raw: string;
  try {
    raw = readFileSync(path.join(dataDir, ".owner"), "utf8").trim();
  } catch {
    return null;
  }
  const pid = Number(raw);
  if (!Number.isInteger(pid) || pid <= 0 || pid === process.pid) return null;
  try {
    process.kill(pid, 0);
    return pid;
  } catch (error) {
    // EPERM: 进程存在但属于其他用户；ESRCH: 进程已退出
    return (error as NodeJS.ErrnoException).code === "EPERM" ? pid : null;
  }
}
