/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 */

const hits = new Map<string, number[]>();

export function allowRequest(key: string, maxHits: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((time) => now - time < windowMs);
  if (recent.length >= maxHits) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function socketKey(req: { socket?: { remoteAddress?: string } }) {
  return req.socket?.remoteAddress || "unknown";
}
