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
