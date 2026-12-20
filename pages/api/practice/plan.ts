import type { NextApiRequest, NextApiResponse } from "next";
import { aiApi } from "@/services/api";
import { readAuthUser } from "@/services/auth";
import {
  aiLimitKey,
  allowAiRequest,
  getServerAiAuthorization,
} from "@/services/aiToken";
import { recentHistory } from "@/services/practiceStore";
import { buildHistoryPlan } from "@/services/practicePlan";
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

  const history = await recentHistory(Number(user.id));
  const today = acceptPracticeDay(req.query.day);
  const fallback = buildHistoryPlan({
    today,
    checkins: history.checkins.map((row) => ({
      practicedOn: row.practiced_on,
      minutes: row.minutes,
      note: row.note,
      source: row.source,
    })),
    recordings: history.recordings.map((row) => ({
      practicedOn: row.practiced_on,
      kind: row.kind,
      durationSeconds: row.duration_seconds,
      title: row.title,
    })),
    activities: history.activities.map((row) => ({
      practicedOn: row.practiced_on,
      activity: row.activity,
      seconds: row.seconds,
    })),
  });

  const authorization = getServerAiAuthorization();
  if (!authorization) {
    return res.status(200).json(fallback);
  }
  if (!allowAiRequest(aiLimitKey(Number(user.id), req))) {
    return res.status(200).json(fallback);
  }

  try {
    const response = await aiApi.post(
      "/v4/chat/completions",
      {
        model: "glm-4.5-air",
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content:
              "你是吉他练习助手。只根据提供的打卡、时长、备注、练习停留和录音元数据给建议。不要声称听过录音或给演奏打分。用中文，给出今天练什么和下一步。",
          },
          {
            role: "user",
            content: JSON.stringify({
              today,
              checkins: history.checkins,
              recordings: history.recordings.map((row) => ({
                practicedOn: row.practiced_on,
                kind: row.kind,
                durationSeconds: row.duration_seconds,
                title: row.title,
              })),
              activities: history.activities,
            }),
          },
        ],
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: authorization,
        },
      }
    );
    const content = String(
      response.choices?.[0]?.message?.content ?? ""
    ).trim();
    if (!content) return res.status(200).json(fallback);
    return res.status(200).json({
      mode: "model",
      modelNeeded: "",
      summary: content,
      actions: [],
      today: [],
      next: [],
    });
  } catch {
    return res.status(200).json(fallback);
  }
}
