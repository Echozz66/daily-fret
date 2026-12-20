import type { NextApiRequest, NextApiResponse } from "next";
import { readAuthUser } from "@/services/auth";
import { addActivity, upsertCheckin } from "@/services/practiceStore";
import { acceptPracticeDay } from "@/utils/practiceDate";

const ACTIVITIES = new Set(["tutorial", "ear", "chord", "fretboard", "rhythm"]);
const CHECKIN_SECONDS = 45;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const user = await readAuthUser(req);
  if (!user?.id) return res.status(401).json({ error: "USER NOT LOGIN" });

  const activity = String(req.body?.activity ?? "");
  const seconds = Math.round(Number(req.body?.seconds));
  if (!ACTIVITIES.has(activity) || !Number.isFinite(seconds) || seconds < 1) {
    return res.status(400).json({ error: "INVALID_ACTIVITY" });
  }

  const practicedOn = acceptPracticeDay(req.body?.practicedOn);
  const total = await addActivity({
    userId: Number(user.id),
    practicedOn,
    activity,
    seconds: Math.min(seconds, 120),
  });

  let checkin = null;
  if (total >= CHECKIN_SECONDS) {
    checkin = await upsertCheckin({
      userId: Number(user.id),
      practicedOn,
      minutes: Math.max(1, Math.round(total / 60)),
      note: "乐理或练耳",
      source: "theory",
      keepExistingNote: true,
    });
  }

  return res
    .status(200)
    .json({ seconds: total, checkedIn: Boolean(checkin), checkin });
}
