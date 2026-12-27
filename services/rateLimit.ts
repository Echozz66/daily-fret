/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 */

const hits = new Map<string, number[]>();
const MAX_KEYS = 5000;

export function allowRequest(key: string, maxHits: number, windowMs: number) {
  const now = Date.now();
  if (hits.size > MAX_KEYS) {
    hits.forEach((times, k) => {
      const alive = times.filter((time) => now - time < windowMs);
      if (alive.length === 0) hits.delete(k);
      else hits.set(k, alive);
    });
  }
  const recent = (hits.get(key) || []).filter((time) => now - time < windowMs);
  if (recent.length >= maxHits) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function socketKey(req: {
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}) {
  const forwarded = req.headers?.["x-forwarded-for"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const firstIp = raw?.split(",")[0]?.trim();
  return firstIp || req.socket?.remoteAddress || "unknown";
}
