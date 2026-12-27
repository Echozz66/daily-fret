import crypto from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { getAuthSecret } from "./constants";

export const STREAM_TOKEN_TTL_SECONDS = 30 * 60;

export function getRecordingDir(): string {
  return path.resolve(
    process.env.PRACTICE_RECORDING_DIR?.trim() ||
      path.join(process.cwd(), ".data", "practice-recordings")
  );
}

export function resolveSafeRecordingPath(storageName: string): string {
  if (!storageName || path.isAbsolute(storageName)) {
    throw new Error("INVALID_STORAGE_PATH");
  }
  const normalized = path.posix.normalize(storageName.replace(/\\/g, "/"));
  if (
    normalized.startsWith("..") ||
    normalized.includes("/../") ||
    normalized === "."
  ) {
    throw new Error("INVALID_STORAGE_PATH");
  }
  const root = getRecordingDir();
  const target = path.resolve(root, normalized);
  if (!target.startsWith(root + path.sep)) {
    throw new Error("INVALID_STORAGE_PATH");
  }
  return target;
}

export async function saveRecordingFile(
  sourceFilePath: string,
  storageName: string
): Promise<number> {
  const dest = resolveSafeRecordingPath(storageName);
  await mkdir(path.dirname(dest), { recursive: true });
  try {
    await pipeline(createReadStream(sourceFilePath), createWriteStream(dest));
    const info = await stat(dest);
    return info.size;
  } catch (error) {
    await unlink(dest).catch(() => undefined);
    throw error;
  }
}

export async function statRecordingFile(storageName: string) {
  const filePath = resolveSafeRecordingPath(storageName);
  return stat(filePath);
}

export function openRecordingStream(
  storageName: string,
  range?: { start: number; end: number }
) {
  const filePath = resolveSafeRecordingPath(storageName);
  return range
    ? createReadStream(filePath, { start: range.start, end: range.end })
    : createReadStream(filePath);
}

export async function deleteRecordingFile(storageName: string): Promise<void> {
  try {
    const filePath = resolveSafeRecordingPath(storageName);
    await unlink(filePath);
  } catch (error: any) {
    if (error?.code !== "ENOENT") {
      console.error("Failed to delete recording file:", error);
    }
  }
}

export type ParsedRange =
  | { valid: true; start: number; end: number }
  | { valid: false };

export function parseRangeHeader(
  rangeHeader: string | undefined,
  totalSize: number
): ParsedRange | null {
  if (!rangeHeader) return null;
  if (totalSize <= 0) return { valid: false };
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match) return { valid: false };

  const [, startStr, endStr] = match;
  if (startStr === "" && endStr === "") return { valid: false };

  let start: number;
  let end: number;
  if (startStr === "") {
    const suffix = Number(endStr);
    if (!Number.isInteger(suffix) || suffix <= 0) return { valid: false };
    start = Math.max(0, totalSize - suffix);
    end = totalSize - 1;
  } else {
    start = Number(startStr);
    end = endStr === "" ? totalSize - 1 : Number(endStr);
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      start >= totalSize ||
      end < start
    ) {
      return { valid: false };
    }
    end = Math.min(end, totalSize - 1);
  }

  return { valid: true, start, end };
}

function hmacSignature(payload: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
}

export function signRecordingStreamToken(
  recordingId: number,
  userId: number,
  nowMs = Date.now(),
  secret = getAuthSecret()
): { streamToken: string; expiresAt: number } {
  const exp = Math.floor(nowMs / 1000) + STREAM_TOKEN_TTL_SECONDS;
  const payload = `${recordingId}.${userId}.${exp}`;
  return {
    streamToken: `${payload}.${hmacSignature(payload, secret)}`,
    expiresAt: exp * 1000,
  };
}

export function verifyRecordingStreamToken(
  token: string,
  expectedRecordingId: number,
  nowMs = Date.now(),
  secret = getAuthSecret()
): number | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;

  const [idStr, userStr, expStr, providedSig] = parts;
  const id = Number(idStr);
  const userId = Number(userStr);
  const exp = Number(expStr);
  if (
    !Number.isInteger(id) ||
    id !== expectedRecordingId ||
    !Number.isInteger(userId) ||
    userId <= 0 ||
    !Number.isInteger(exp) ||
    exp < Math.floor(nowMs / 1000)
  ) {
    return null;
  }

  const expectedSig = hmacSignature(`${idStr}.${userStr}.${expStr}`, secret);
  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  return userId;
}
