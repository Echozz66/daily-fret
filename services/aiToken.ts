/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 *
 * Mint the Zhipu request token on the server only. Never send it to the browser.
 */
import jwt from "jsonwebtoken";

export function getServerAiAuthorization(): string | null {
  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey || !apiKey.includes(".")) return null;

  const [id, secret] = apiKey.split(".");
  if (!id || !secret) return null;

  const token = jwt.sign(
    {
      api_key: id,
      exp: Date.now() + 1000 * 60 * 60,
      timestamp: Date.now(),
    },
    secret,
    {
      header: { alg: "HS256", sign_type: "SIGN" },
    } as jwt.SignOptions
  );
  return token;
}

const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 30;

export function allowAiRequest(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_HITS) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

export function requestIp(req: { headers: Record<string, any>; socket?: any }) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}
