/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 *
 * Replica-local AUTH_SECRET / PASSWORD_SALT. These are generated for this
 * copy only and are not the original author's secrets.
 */
import crypto from "crypto";
import { sql } from "./db";

type SecretName = "AUTH_SECRET" | "PASSWORD_SALT";

const cache: Partial<Record<SecretName, string>> = {};
let loading: Promise<void> | null = null;

async function loadOrCreate(name: SecretName): Promise<string> {
  const fromEnv = process.env[name]?.trim();
  if (fromEnv) return fromEnv;

  const existing = await sql<{ value: string }>(
    "select value from replica_secret where name = $1",
    [name]
  );
  if (existing[0]?.value) return existing[0].value;

  const generated = crypto.randomBytes(32).toString("hex");
  await sql(
    "insert into replica_secret (name, value) values ($1, $2) on conflict (name) do nothing",
    [name, generated]
  );
  const stored = await sql<{ value: string }>(
    "select value from replica_secret where name = $1",
    [name]
  );
  return stored[0]?.value || generated;
}

export async function ensureReplicaSecrets() {
  if (cache.AUTH_SECRET && cache.PASSWORD_SALT) return;
  loading ??= (async () => {
    cache.AUTH_SECRET = await loadOrCreate("AUTH_SECRET");
    cache.PASSWORD_SALT = await loadOrCreate("PASSWORD_SALT");
  })().finally(() => {
    loading = null;
  });
  await loading;
}

export function getReplicaSecret(name: SecretName): string {
  const fromEnv = process.env[name]?.trim();
  if (fromEnv) return fromEnv;
  if (cache[name]) return cache[name]!;
  throw new Error(`${name} is not ready`);
}
