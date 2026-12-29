/**
 * Modified 2026-12-29 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 */
import type { NextApiRequest, NextApiResponse } from "next";
import { performLocalAutoLogin } from "@/services/localAutoLogin";
import { response } from "@/services/utils";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  try {
    const result = await performLocalAutoLogin(req);
    if (result.ok === false) {
      return res.status(result.status).json({ error: result.error });
    }
    return response(res, result.user);
  } catch (error: any) {
    console.error("Local auto-login error:", error);
    return res.status(500).json({ error: "LOCAL AUTO LOGIN FAILED" });
  }
}
