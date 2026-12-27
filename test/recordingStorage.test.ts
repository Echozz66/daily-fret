// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  deleteRecordingFile,
  openRecordingStream,
  parseRangeHeader,
  resolveSafeRecordingPath,
  saveRecordingFile,
  signRecordingStreamToken,
  statRecordingFile,
  verifyRecordingStreamToken,
} from "../services/recordingStorage";

const storageDir = mkdtempSync(path.join(os.tmpdir(), "daily-fret-rec-"));
const sourceDir = mkdtempSync(path.join(os.tmpdir(), "daily-fret-src-"));
process.env.PRACTICE_RECORDING_DIR = storageDir;

afterAll(() => {
  rmSync(storageDir, { recursive: true, force: true });
  rmSync(sourceDir, { recursive: true, force: true });
});

describe("parseRangeHeader & recordingStorage", () => {
  it("parses valid byte ranges and rejects out-of-bounds ranges", () => {
    expect(parseRangeHeader(undefined, 100)).toBeNull();
    expect(parseRangeHeader("bytes=0-9", 100)).toEqual({
      valid: true,
      start: 0,
      end: 9,
    });
    expect(parseRangeHeader("bytes=50-", 100)).toEqual({
      valid: true,
      start: 50,
      end: 99,
    });
    expect(parseRangeHeader("bytes=-10", 100)).toEqual({
      valid: true,
      start: 90,
      end: 99,
    });
    expect(parseRangeHeader("bytes=100-110", 100)).toEqual({ valid: false });
    expect(parseRangeHeader("bytes=20-10", 100)).toEqual({ valid: false });
  });

  it("blocks path traversal and streams byte ranges cleanly", async () => {
    expect(() => resolveSafeRecordingPath("../etc/passwd")).toThrow();
    expect(() => resolveSafeRecordingPath("/abs/path.mp4")).toThrow();

    const src = path.join(sourceDir, "sample.bin");
    writeFileSync(src, Buffer.from("0123456789abcdef"));
    expect(await saveRecordingFile(src, "7/demo.mp4")).toBe(16);

    const chunks: Buffer[] = [];
    for await (const chunk of openRecordingStream("7/demo.mp4", {
      start: 4,
      end: 9,
    })) {
      chunks.push(Buffer.from(chunk));
    }
    expect(Buffer.concat(chunks).toString("utf8")).toBe("456789");

    await deleteRecordingFile("7/demo.mp4");
    await expect(statRecordingFile("7/demo.mp4")).rejects.toThrow();
  });

  it("signs and verifies HMAC stream tokens strictly", () => {
    const secret = "unit-test-secret";
    const now = 1_700_000_000_000;
    const { streamToken } = signRecordingStreamToken(42, 7, now, secret);
    expect(
      verifyRecordingStreamToken(streamToken, 42, now + 60_000, secret)
    ).toBe(7);
    expect(
      verifyRecordingStreamToken(streamToken, 43, now + 60_000, secret)
    ).toBeNull();
    expect(
      verifyRecordingStreamToken(streamToken, 42, now + 31 * 60 * 1000, secret)
    ).toBeNull();
    expect(
      verifyRecordingStreamToken(
        streamToken.slice(0, -1) + "X",
        42,
        now,
        secret
      )
    ).toBeNull();
  });
});
