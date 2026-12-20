/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 *
 * Unused invitation codes are returned before the first account exists,
 * and afterwards only to the earliest account. They are not stored in source.
 */
import type { NextApiRequest, NextApiResponse } from "next";
import { readAuthUser } from "@/services/auth";
import { client } from "@/services/client";
import { listUnusedInvites } from "@/services/replicaInvites";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
  if (published) {
    const users = await client
      .from("user")
      .select("id")
      .order("id", { ascending: true })
      .range(0, 0);
    const adminId = users.data?.[0]?.id;
    if (adminId != null) {
      const user = await readAuthUser(req);
      if (!user || user.id !== adminId) {
        return res.status(401).json({ error: "UNAUTHORIZED" });
      }
    }
  }

  const rows = await listUnusedInvites();
  return res.status(200).json({
    codes: rows.map((row) => row.code),
  });
}
