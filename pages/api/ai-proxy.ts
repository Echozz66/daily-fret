// Next.js API route support: https://nextjs.org/docs/api-routes/introduction
import { aiApi, authErrorMiddleware } from "@/services/api";
import { readAuthUser } from "@/services/auth";
import {
  aiLimitKey,
  allowAiRequest,
  getServerAiAuthorization,
} from "@/services/aiToken";
import { AIResponse } from "@/typings/response";
import _ from "lodash";
import type { NextApiRequest, NextApiResponse } from "next";

// Modified 2026-12-20 for an unofficial MoonBox replica.
// Original work: moayuisuda/two-moons (GPL-3.0).

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<AIResponse>
) {
  const { messages, temperature = 0.95 } = req.body;

  if (!process.env.AI_API_KEY?.trim()) {
    res
      .status(200)
      .json(
        "此非官方副本未配置原项目的智谱 AI_API_KEY，无法连接原云端服务。" as any
      );
    return;
  }

  const user = await readAuthUser(req);
  if (!user) {
    res.status(401).json({ error: "USER NOT LOGIN" } as any);
    return;
  }

  if (!allowAiRequest(aiLimitKey(user.id, req))) {
    res.status(429).json("请求过于频繁，请稍后再试" as any);
    return;
  }

  const authorization = getServerAiAuthorization();
  if (!authorization) {
    res
      .status(200)
      .json(
        "此非官方副本未配置原项目的智谱 AI_API_KEY，无法连接原云端服务。" as any
      );
    return;
  }

  let result;
  try {
    const response = await aiApi.post(
      "/v4/chat/completions",
      {
        model: "glm-4.5-air",
        temperature,
        messages,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: authorization,
        },
      }
    );

    const { content } = response.choices[0].message;
    result = content;
  } catch (e) {
    if (!authErrorMiddleware(e)) {
      res.status(401).json({ error: "USER NOT LOGIN" });
      return;
    }
    result = {
      role: "temp",
      content: "Mooner 没有回应你的问题，请重试",
    };
  }

  res.status(200).json(result);
}
