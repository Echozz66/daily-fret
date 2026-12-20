import type { NextApiRequest, NextApiResponse } from "next";
import { readAuthUser } from "@/services/auth";
import { getMonth } from "@/services/practiceStore";
import { acceptPracticeDay, todayShanghai } from "@/utils/practiceDate";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const user = await readAuthUser(req);
  if (!user?.id) return res.status(401).json({ error: "USER NOT LOGIN" });

  const monthRaw = String(req.query.month ?? "");
  const month = /^\d{4}-\d{2}$/.test(monthRaw)
    ? monthRaw
    : todayShanghai().slice(0, 7);
  const data = await getMonth(
    Number(user.id),
    month,
    acceptPracticeDay(req.query.day)
  );
  return res.status(200).json(data);
}
