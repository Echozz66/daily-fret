/**
 * @vitest-environment node
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { NextApiRequest } from "next";
import jwt from "jsonwebtoken";
import { client } from "@/services/client";
import { getAuthSecret } from "@/services/constants";
import {
  isLoopbackAddress,
  localAutoLoginDenial,
  performLocalAutoLogin,
} from "@/services/localAutoLogin";
import { ensureReplicaSecrets } from "@/services/replicaSecrets";
import { sql } from "@/services/db";
import handler from "@/pages/api/user/local-auto-login";

const ENV_KEYS = [
  "LOCAL_AUTO_LOGIN_USER",
  "CURSOR_APP_ID",
  "VERCEL",
  "DATABASE_URL",
] as const;

const originalEnv = Object.fromEntries(
  ENV_KEYS.map((key) => [key, process.env[key]])
);

function mockReq(remoteAddress?: string): NextApiRequest {
  return {
    method: "POST",
    socket: { remoteAddress },
  } as NextApiRequest;
}

function mockRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    },
  };
  return res;
}

function restoreEnv() {
  for (const key of ENV_KEYS) {
    const value = originalEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

describe("local auto-login guards", () => {
  beforeEach(() => {
    restoreEnv();
    delete process.env.LOCAL_AUTO_LOGIN_USER;
    delete process.env.CURSOR_APP_ID;
    delete process.env.VERCEL;
    delete process.env.DATABASE_URL;
  });

  afterEach(() => {
    restoreEnv();
  });

  it("treats loopback addresses as local", () => {
    expect(isLoopbackAddress("127.0.0.1")).toBe(true);
    expect(isLoopbackAddress("::1")).toBe(true);
    expect(isLoopbackAddress("::ffff:127.0.0.1")).toBe(true);
    expect(isLoopbackAddress("localhost")).toBe(true);
    expect(isLoopbackAddress("8.8.8.8")).toBe(false);
    expect(isLoopbackAddress(undefined)).toBe(false);
  });

  it("is disabled when LOCAL_AUTO_LOGIN_USER is unset", async () => {
    const denied = localAutoLoginDenial(mockReq("127.0.0.1"));
    expect(denied).toEqual({
      ok: false,
      status: 404,
      error: "LOCAL AUTO LOGIN DISABLED",
    });

    const res = mockRes();
    await handler(mockReq("127.0.0.1"), res as any);
    expect(res.statusCode).toBe(404);
  });

  it("is refused on non-loopback requests", async () => {
    process.env.LOCAL_AUTO_LOGIN_USER = "Ekko";
    const denied = localAutoLoginDenial(mockReq("203.0.113.10"));
    expect(denied).toEqual({
      ok: false,
      status: 403,
      error: "LOCAL AUTO LOGIN REFUSED",
    });

    const res = mockRes();
    await handler(mockReq("203.0.113.10"), res as any);
    expect(res.statusCode).toBe(403);
  });

  it("is refused in published or remote-db mode", async () => {
    process.env.LOCAL_AUTO_LOGIN_USER = "Ekko";

    process.env.CURSOR_APP_ID = "app_published";
    expect(localAutoLoginDenial(mockReq("127.0.0.1"))?.ok).toBe(false);
    delete process.env.CURSOR_APP_ID;

    process.env.DATABASE_URL = "postgres://remote/db";
    expect(localAutoLoginDenial(mockReq("127.0.0.1"))?.ok).toBe(false);
    delete process.env.DATABASE_URL;

    process.env.VERCEL = "1";
    const res = mockRes();
    await handler(mockReq("127.0.0.1"), res as any);
    expect(res.statusCode).toBe(403);
  });
});

describe("local auto-login user lookup", () => {
  beforeEach(async () => {
    restoreEnv();
    delete process.env.CURSOR_APP_ID;
    delete process.env.VERCEL;
    delete process.env.DATABASE_URL;
    process.env.LOCAL_AUTO_LOGIN_USER = "Ekko";
    await sql('delete from "user" where name = $1', ["Ekko"]);
  });

  afterEach(async () => {
    await sql('delete from "user" where name = $1', ["Ekko"]);
    restoreEnv();
  });

  it("creates a missing user in a fresh local DB and returns a valid token", async () => {
    const result = await performLocalAutoLogin(mockReq("127.0.0.1"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.user.name).toBe("Ekko");
    expect(result.user.id).toBeTruthy();
    expect(result.user.token).toBeTruthy();

    await ensureReplicaSecrets();
    const decoded = jwt.verify(result.user.token, getAuthSecret()) as {
      id: number | string;
    };
    expect(String(decoded.id)).toBe(String(result.user.id));

    const rows = await sql<{ name: string; password: string }>(
      'select name, password from "user" where name = $1',
      ["Ekko"]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].password).toMatch(/^[0-9a-f]+$/);
    expect(rows[0].password.length).toBeGreaterThan(20);
  });

  it("finds an existing user instead of creating another", async () => {
    await ensureReplicaSecrets();
    const { data: created, error } = await client
      .from("user")
      .insert({
        name: "Ekko",
        password: "existing-hash",
      })
      .select("id, name")
      .single();
    expect(error).toBeNull();

    const result = await performLocalAutoLogin(mockReq("::1"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(String(result.user.id)).toBe(String(created.id));
    expect(result.user.name).toBe("Ekko");

    const rows = await sql<{ id: number }>(
      'select id from "user" where name = $1',
      ["Ekko"]
    );
    expect(rows).toHaveLength(1);

    const res = mockRes();
    await handler(mockReq("127.0.0.1"), res as any);
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      name: "Ekko",
      id: created.id,
    });
    expect((res.body as { token: string }).token).toBeTruthy();
  });
});
