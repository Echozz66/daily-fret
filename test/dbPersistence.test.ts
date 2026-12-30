import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

// PGlite 已整体 mock，不会真的读写磁盘；给个独立临时目录只为通过测试环境保护
process.env.PGLITE_DATA_DIR = mkdtempSync(
  join(tmpdir(), "daily-fret-db-persistence-test-")
);
const dataDir = process.env.PGLITE_DATA_DIR;

const { ctorArgs } = vi.hoisted(() => ({
  ctorArgs: [] as (string | undefined)[],
}));

vi.mock("@electric-sql/pglite", () => ({
  PGlite: class {
    constructor(dir?: string) {
      ctorArgs.push(dir);
    }
    async exec() {}
    async query() {
      return { rows: [] };
    }
    async transaction(fn: (tx: unknown) => Promise<void>) {
      await fn({ exec: async () => {}, query: async () => ({ rows: [] }) });
    }
    async close() {}
  },
}));

vi.mock("node:fs/promises", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:fs/promises")>();
  return { ...original, readdir: async () => [] };
});

const importDb = async (nodeEnv: string) => {
  vi.resetModules();
  delete (globalThis as Record<string, unknown>).dbLocal;
  delete (globalThis as Record<string, unknown>).dbPool;
  delete process.env.DATABASE_URL;
  vi.stubEnv("NODE_ENV", nodeEnv);
  return import("@/services/db");
};

describe("数据库持久化", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    ctorArgs.length = 0;
  });

  it("生产模式也使用持久化数据目录，不用内存库", async () => {
    const { sql } = await importDb("production");
    await sql("select 1");
    expect(ctorArgs[0]).toBe(dataDir);
  });

  it("开发模式使用持久化数据目录", async () => {
    const { sql } = await importDb("development");
    await sql("select 1");
    expect(ctorArgs[0]).toBe(dataDir);
  });
});
