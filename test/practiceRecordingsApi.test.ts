import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const { state } = vi.hoisted(() => ({
  state: { sourcePath: "" as string },
}));

vi.mock("formidable", () => ({
  IncomingForm: class {
    constructor(_options: unknown) {}
    parse(
      _req: unknown,
      callback: (err: unknown, fields: unknown, files: unknown) => void
    ) {
      callback(
        null,
        {
          practicedOn: ["2026-12-23"],
          durationSeconds: ["60"],
          title: ["练习"],
        },
        { file: [{ filepath: state.sourcePath, mimetype: "video/webm" }] }
      );
    }
  },
}));
vi.mock("@/services/auth", () => ({
  readAuthUser: vi.fn(async () => ({ id: "7" })),
}));
vi.mock("@/services/rateLimit", () => ({
  allowRequest: vi.fn(() => true),
}));
vi.mock("@/services/practiceStore", () => ({
  insertRecording: vi.fn(async () => {
    throw new Error("db down");
  }),
  upsertCheckin: vi.fn(async () => ({})),
}));

import handler from "@/pages/api/practice/recordings";

const USER_DIR = path.resolve(
  process.cwd(),
  ".data",
  "practice-recordings",
  "7"
);

let tempDir: string;

function fakeResponse() {
  return {
    statusCode: 0,
    body: null as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
}

beforeAll(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "practice-upload-"));
  state.sourcePath = path.join(tempDir, "take.webm");
  await writeFile(state.sourcePath, Buffer.alloc(1234, 1));
});

afterAll(async () => {
  await rm(tempDir, { recursive: true, force: true });
  await rm(USER_DIR, { recursive: true, force: true });
});

describe("POST /api/practice/recordings", () => {
  it("元数据写入失败时删除已落盘的文件", async () => {
    const res = fakeResponse();
    await handler({ method: "POST" } as never, res as never);

    expect(res.statusCode).toBe(500);
    const leftovers = await readdir(USER_DIR).catch(() => [] as string[]);
    expect(leftovers).toEqual([]);
  });
});
