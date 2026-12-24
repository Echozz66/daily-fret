import { afterEach, describe, expect, it, vi } from "vitest";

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
  process.env.NODE_ENV = nodeEnv;
  return import("@/services/db");
};

describe("数据库持久化", () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    ctorArgs.length = 0;
  });

  it("生产模式也使用持久化数据目录，不用内存库", async () => {
    const { sql } = await importDb("production");
    await sql("select 1");
    expect(ctorArgs[0]).toBe(".pglite");
  });

  it("开发模式使用持久化数据目录", async () => {
    const { sql } = await importDb("development");
    await sql("select 1");
    expect(ctorArgs[0]).toBe(".pglite");
  });
});
