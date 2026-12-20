/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 *
 * Invitation codes are generated at runtime and stored in the database.
 * They are not written into shipped source files.
 */
import crypto from "crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { sql } from "./db";

const BOOTSTRAP_COUNT = 5;

function newInviteCode() {
  return crypto.randomBytes(6).toString("hex").toUpperCase();
}

export async function ensureReplicaInvites() {
  await sql("delete from invitation where code like 'REPLICAINVITE%'");

  const unused = await sql<{ code: string }>(
    "select code from invitation where used = false order by created_at asc"
  );
  if (unused.length === 0) {
    for (let i = 0; i < BOOTSTRAP_COUNT; i += 1) {
      await sql(
        "insert into invitation (code, used) values ($1, false) on conflict (code) do nothing",
        [newInviteCode()]
      );
    }
  }

  const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
  if (published) return;

  const codes = await sql<{ code: string }>(
    "select code from invitation where used = false order by created_at asc"
  );
  const dir = path.join(process.cwd(), ".data");
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, "replica-invites.txt"),
    `${codes.map((row) => row.code).join("\n")}\n`,
    "utf8"
  );
}

export async function listUnusedInvites() {
  await ensureReplicaInvites();
  return sql<{ code: string }>(
    "select code from invitation where used = false order by created_at asc"
  );
}
