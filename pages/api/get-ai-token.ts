/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 *
 * Without the original Zhipu AI_API_KEY this endpoint cannot mint a token.
 */
import type { NextApiRequest, NextApiResponse } from "next";
import jwt from "jsonwebtoken";

type AIResponse = {
  token?: string;
  error?: string;
};

const API_KEY = process.env.AI_API_KEY?.trim();

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<AIResponse>
) {
  if (!API_KEY || !API_KEY.includes(".")) {
    return res.status(503).json({
      error: "AI_API_KEY is not configured for this unofficial replica",
    });
  }

  const headers = { alg: "HS256", sign_type: "SIGN" };
  const [id, secret] = API_KEY.split(".");
  const payload = {
    api_key: id,
    exp: Date.now() + 1000 * 60 * 60 * 1,
    timestamp: Date.now(),
  };

  const token = jwt.sign(payload, secret, {
    header: headers,
  });

  res.status(200).json({ token });
}
