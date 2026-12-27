import type { NextApiRequest, NextApiResponse } from "next";
import { readAuthUser } from "@/services/auth";
import { updateCheckinNote } from "@/services/practiceStore";
import { isDateStr, todayShanghai } from "@/utils/practiceDate";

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
  const raw = req.body?.practicedOn;
  const today = todayShanghai();
  const practicedOn =
    typeof raw === "string" && isDateStr(raw) && raw <= today ? raw : today;
  const checkin = await updateCheckinNote({
    userId: Number(user.id),
    practicedOn,
    note: note || null,
  });
  if (!checkin) {
    return res.status(409).json({ error: "今天还没打卡，备注会在打卡后保存" });
  }
  return res.status(200).json({ checkin });
}
