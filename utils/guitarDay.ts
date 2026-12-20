export const GUITAR_DAY_SECONDS = 600;
export const SESSION_DELTA_MAX = 30;

export function isGuitarDayComplete(seconds: number): boolean {
  return Number.isFinite(seconds) && seconds >= GUITAR_DAY_SECONDS;
}

export function clampSessionDelta(seconds: number): number | null {
  if (!Number.isFinite(seconds)) return null;
  const rounded = Math.round(seconds);
  if (rounded < 1) return null;
  return Math.min(rounded, SESSION_DELTA_MAX);
}

export function sessionMinutes(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.max(1, Math.round(seconds / 60));
}

export function takeFlushableSeconds(
  pendingMs: number,
  max = SESSION_DELTA_MAX
): { seconds: number; restMs: number } {
  if (!Number.isFinite(pendingMs) || pendingMs < 1000) {
    return { seconds: 0, restMs: Math.max(0, pendingMs) };
  }
  const whole = Math.floor(pendingMs / 1000);
  const seconds = Math.min(whole, max);
  return { seconds, restMs: pendingMs - seconds * 1000 };
}

export function clampSessionByElapsed(
  requested: number,
  elapsedSeconds: number | null
): number | null {
  const delta = clampSessionDelta(requested);
  if (delta === null) return null;
  if (elapsedSeconds === null) return delta;
  const allowed = Math.floor(elapsedSeconds);
  if (allowed < 1) return 0;
  return Math.min(delta, allowed);
}
