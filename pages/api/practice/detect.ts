import type { NextApiRequest, NextApiResponse } from "next";
import { readAuthUser } from "@/services/auth";
import { getDetect } from "@/services/practiceDetect";
import { acceptPracticeDay } from "@/utils/practiceDate";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const user = await readAuthUser(req);
  if (!user?.id) return res.status(401).json({ error: "USER NOT LOGIN" });
  const day = acceptPracticeDay(req.query.day);
  return res.status(200).json(await getDetect(Number(user.id), day));
}
