import type { NextApiRequest, NextApiResponse } from "next";
import { readAuthUser } from "@/services/auth";
import { ensureReplicaSecrets } from "@/services/replicaSecrets";
import { getRecording } from "@/services/practiceStore";
import { signRecordingStreamToken } from "@/services/recordingStorage";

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

  await ensureReplicaSecrets();
  const { streamToken, expiresAt } = signRecordingStreamToken(
    id,
    Number(user.id)
  );
  return res.status(200).json({ streamToken, expiresAt });
}
