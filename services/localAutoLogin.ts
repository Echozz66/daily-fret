/**
 * Modified 2026-12-29 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 *
 * Opt-in local-only auto-login. Disabled unless LOCAL_AUTO_LOGIN_USER is set,
 * and refused outside loopback or when this process is a published/cloud app.
 */
import crypto from "crypto";
import type { NextApiRequest } from "next";
import jwt from "jsonwebtoken";
import { getAuthSecret } from "@/services/constants";
import { ensureReplicaSecrets } from "@/services/replicaSecrets";
import { client } from "@/services/client";
import { genHash } from "@/utils/crypto";

export type LocalAutoLoginUser = {
  id: number | string;
  name: string;
  token: string;
};

export type LocalAutoLoginResult =
  | { ok: true; user: LocalAutoLoginUser }
  | { ok: false; status: number; error: string };

const LOOPBACK_ADDRESSES = new Set(["127.0.0.1", "::1", "localhost"]);

export function localAutoLoginUserName() {
  return process.env.LOCAL_AUTO_LOGIN_USER?.trim() ?? "";
}

export function isLoopbackAddress(address: string | undefined) {
  if (!address) return false;
  const normalized = address
    .trim()
    .toLowerCase()
    .replace(/^::ffff:/, "");
  return LOOPBACK_ADDRESSES.has(normalized);
}

export function requestRemoteAddress(req: NextApiRequest) {
  return req.socket?.remoteAddress;
}

export function isLocalAutoLoginRuntime() {
  if ((process.env.CURSOR_APP_ID?.trim() ?? "") !== "") return false;
  if ((process.env.VERCEL?.trim() ?? "") !== "") return false;
  if ((process.env.DATABASE_URL?.trim() ?? "") !== "") return false;
  return true;
}

export function localAutoLoginDenial(
  req: NextApiRequest
): Extract<LocalAutoLoginResult, { ok: false }> | null {
  if (!localAutoLoginUserName()) {
    return { ok: false, status: 404, error: "LOCAL AUTO LOGIN DISABLED" };
  }
  if (!isLocalAutoLoginRuntime()) {
    return { ok: false, status: 403, error: "LOCAL AUTO LOGIN REFUSED" };
  }
  if (!isLoopbackAddress(requestRemoteAddress(req))) {
    return { ok: false, status: 403, error: "LOCAL AUTO LOGIN REFUSED" };
  }
  return null;
}

function issueUserToken(id: number | string) {
  const headers = { alg: "HS256", sign_type: "SIGN" };
  return jwt.sign({ id, timestamp: Date.now() }, getAuthSecret(), {
    header: headers,
    expiresIn: "5d",
  });
}

async function findUserByName(name: string) {
  const { data, error } = await client
    .from("user")
    .select("id, name")
    .eq("name", name)
    .single();

  if (error && error.code !== "PGRST116") {
    throw error;
  }
  return data as { id: number | string; name: string } | null;
}

async function findOrCreateLocalUser(name: string) {
  const existing = await findUserByName(name);
  if (existing) return existing;

  const password = crypto.randomBytes(32).toString("hex");
  const { data: created, error: createError } = await client
    .from("user")
    .insert({
      name,
      password: genHash(password),
    })
    .select("id, name")
    .single();

  if (created) return created as { id: number | string; name: string };

  // 并发创建时唯一约束会失败，再读一次已写入的用户
  const raced = await findUserByName(name);
  if (raced) return raced;
  throw createError ?? new Error("Failed to create local auto-login user");
}

export async function performLocalAutoLogin(
  req: NextApiRequest
): Promise<LocalAutoLoginResult> {
  const denied = localAutoLoginDenial(req);
  if (denied) return denied;

  const name = localAutoLoginUserName();
  await ensureReplicaSecrets();
  const user = await findOrCreateLocalUser(name);
  return {
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      token: issueUserToken(user.id),
    },
  };
}
