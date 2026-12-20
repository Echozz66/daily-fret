import type { NextApiRequest, NextApiResponse } from "next";
import { readAuthUser } from "@/services/auth";
import { logScale } from "@/services/practiceDetect";
import { acceptPracticeDay } from "@/utils/practiceDate";
import { MAX_BPM, MIN_BPM } from "@/hooks/useMetronome";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const user = await readAuthUser(req);
  if (!user?.id) return res.status(401).json({ error: "USER NOT LOGIN" });

  const bpm = Math.round(Number(req.body?.bpm));
  if (!Number.isFinite(bpm) || bpm < MIN_BPM || bpm > MAX_BPM) {
    return res.status(400).json({ error: "INVALID_BPM" });
  }
  const practicedOn = acceptPracticeDay(req.body?.practicedOn);
  const scale = await logScale({
    userId: Number(user.id),
    practicedOn,
    bpm,
    clean: Boolean(req.body?.clean),
  });
  return res.status(200).json({ scale });
}
