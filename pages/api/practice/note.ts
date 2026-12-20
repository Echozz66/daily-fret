import type { NextApiRequest, NextApiResponse } from "next";
import { readAuthUser } from "@/services/auth";
import { getSession } from "@/services/practiceDetect";
import { updateCheckinNote, upsertCheckin } from "@/services/practiceStore";
import { acceptPracticeDay } from "@/utils/practiceDate";
import { sessionMinutes } from "@/utils/guitarDay";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const user = await readAuthUser(req);
  if (!user?.id) return res.status(401).json({ error: "USER NOT LOGIN" });

  const note = String(req.body?.note ?? "")
    .trim()
    .slice(0, 200);
  const practicedOn = acceptPracticeDay(req.body?.practicedOn);
  const userId = Number(user.id);
  let checkin = await updateCheckinNote({
    userId,
    practicedOn,
    note: note || null,
  });
  if (!checkin) {
    const session = await getSession(userId, practicedOn);
    if (session.seconds <= 0) {
      return res.status(409).json({ error: "今天还没练琴，备注先记不下来" });
    }
    checkin = await upsertCheckin({
      userId,
      practicedOn,
      minutes: sessionMinutes(session.seconds),
      note: note || null,
      source: "note",
    });
  }
  return res.status(200).json({ checkin });
}
