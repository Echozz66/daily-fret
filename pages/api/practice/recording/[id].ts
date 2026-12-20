import type { NextApiRequest, NextApiResponse } from "next";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { readAuthUser } from "@/services/auth";
import { getRecording } from "@/services/practiceStore";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const user = await readAuthUser(req);
  if (!user?.id) return res.status(401).json({ error: "USER NOT LOGIN" });

  const id = Number(req.query.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "INVALID_ID" });
  }

  const recording = await getRecording(Number(user.id), id);
  if (!recording) return res.status(404).json({ error: "NOT_FOUND" });

  let bytes: Buffer | null = null;
  if (recording.content) {
    bytes = Buffer.isBuffer(recording.content)
      ? recording.content
      : Buffer.from(recording.content);
  } else if (recording.storage_name) {
    const root = path.resolve(process.cwd(), ".data", "practice-recordings");
    const filePath = path.resolve(root, recording.storage_name);
    if (filePath.startsWith(root + path.sep)) {
      bytes = await readFile(filePath).catch(() => null);
    }
  }
  if (!bytes) return res.status(404).json({ error: "FILE_MISSING" });

  res.setHeader("Content-Type", recording.mime);
  res.setHeader("Content-Length", String(bytes.byteLength));
  res.setHeader("Cache-Control", "private, max-age=60");
  res.status(200).send(bytes);
}
