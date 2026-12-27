import type { NextApiRequest, NextApiResponse } from "next";
import { readAuthUser } from "@/services/auth";
import { upsertCheckin } from "@/services/practiceStore";
import { todayShanghai } from "@/utils/practiceDate";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const user = await readAuthUser(req);
  if (!user?.id) return res.status(401).json({ error: "USER NOT LOGIN" });

  const practicedOn = todayShanghai();
  const checkin = await upsertCheckin({
    userId: Number(user.id),
    practicedOn,
    minutes: 1,
    note: null,
    source: "manual",
    keepExistingNote: true,
  });
  return res.status(200).json({ checkin });
}
