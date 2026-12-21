import type { NextApiRequest, NextApiResponse } from "next";
import { readAuthUser } from "@/services/auth";
import { logFretAttempt } from "@/services/practiceDetect";
import { acceptPracticeDay } from "@/utils/practiceDate";
import { isOnNeck } from "@/utils/fretboard";
import { pitchClass } from "@/utils/pitch";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const user = await readAuthUser(req);
  if (!user?.id) return res.status(401).json({ error: "USER NOT LOGIN" });

  const direction = req.body?.direction === "find" ? "find" : "name";
  const prompt = String(req.body?.prompt ?? "").trim();
  const answer = String(req.body?.answer ?? "").trim();
  const reactionMs = Math.round(Number(req.body?.reactionMs));
  const stringIndex =
    req.body?.stringIndex === undefined || req.body?.stringIndex === null
      ? null
      : Number(req.body.stringIndex);
  const fret =
    req.body?.fret === undefined || req.body?.fret === null
      ? null
      : Number(req.body.fret);

  if (
    !prompt ||
    !answer ||
    !Number.isFinite(reactionMs) ||
    reactionMs < 0 ||
    reactionMs > 60000
  ) {
    return res.status(400).json({ error: "INVALID_ATTEMPT" });
  }
  if (direction === "name") {
    if (
      stringIndex === null ||
      fret === null ||
      !isOnNeck(stringIndex, fret) ||
      pitchClass(answer) === null ||
      prompt !== `${stringIndex}-${fret}`
    ) {
      return res.status(400).json({ error: "INVALID_ATTEMPT" });
    }
  } else {
    const asked = /^([0-5]):(.+)$/.exec(prompt);
    if (!asked || pitchClass(asked[2]) === null) {
      return res.status(400).json({ error: "INVALID_ATTEMPT" });
    }
  }

  const practicedOn = acceptPracticeDay(req.body?.practicedOn);
  const attempt = await logFretAttempt({
    userId: Number(user.id),
    practicedOn,
    direction,
    stringIndex,
    fret,
    prompt,
    answer,
    reactionMs,
  });
  return res.status(200).json({ attempt });
}
