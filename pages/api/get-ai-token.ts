/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 *
 * The browser no longer receives a Zhipu bearer token. AI routes sign
 * requests on the server with AI_API_KEY.
 */
import type { NextApiRequest, NextApiResponse } from "next";

type AIResponse = {
  token?: string;
  error?: string;
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<AIResponse>
) {
  if (!process.env.AI_API_KEY?.trim()) {
    return res.status(503).json({
      error: "AI_API_KEY is not configured for this unofficial replica",
    });
  }

  res.status(200).json({ token: "" });
}
