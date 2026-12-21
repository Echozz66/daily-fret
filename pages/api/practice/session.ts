import type { NextApiRequest, NextApiResponse } from "next";
import { readAuthUser } from "@/services/auth";
import { addSessionSeconds, getSession } from "@/services/practiceDetect";
import { upsertCheckin } from "@/services/practiceStore";
import { acceptPracticeDay } from "@/utils/practiceDate";
import {
  clampSessionDelta,
  isGuitarDayComplete,
  sessionMinutes,
} from "@/utils/guitarDay";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const user = await readAuthUser(req);
  if (!user?.id) return res.status(401).json({ error: "USER NOT LOGIN" });

  if (req.method === "GET") {
    const practicedOn = acceptPracticeDay(req.query.day);
    const session = await getSession(Number(user.id), practicedOn);
    return res.status(200).json({
      session,
      complete: isGuitarDayComplete(session.seconds),
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const delta = clampSessionDelta(Number(req.body?.seconds));
  const beatId = String(req.body?.beatId ?? "").trim();
  if (delta === null || !/^[0-9a-f-]{36}$/i.test(beatId)) {
    return res.status(400).json({ error: "INVALID_SECONDS" });
  }
  const practicedOn = acceptPracticeDay(req.body?.practicedOn);
  const result = await addSessionSeconds({
    userId: Number(user.id),
    practicedOn,
    seconds: delta,
    beatId,
  });
  let checkin = null;
  if (result.complete) {
    checkin = await upsertCheckin({
      userId: Number(user.id),
      practicedOn,
      minutes: sessionMinutes(result.session.seconds),
      note: "练琴",
      source: "guitar",
      keepExistingNote: true,
    });
  }
  return res.status(200).json({ ...result, checkin });
}
