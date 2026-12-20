import type { NextApiRequest, NextApiResponse } from "next";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { readAuthUser } from "@/services/auth";
import { getRecording, recordingPath } from "@/services/practiceStore";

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

  const filePath = recordingPath(recording.storage_name);
  try {
    const info = await stat(filePath);
    res.setHeader("Content-Type", recording.mime);
    res.setHeader("Content-Length", String(info.size));
    res.setHeader("Cache-Control", "private, max-age=60");
    createReadStream(filePath).pipe(res);
  } catch {
    return res.status(404).json({ error: "FILE_MISSING" });
  }
}
