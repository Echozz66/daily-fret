export function localDateStr(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
  }).format(new Date());
}

export function isDateStr(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function addDaysStr(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

export function acceptPracticeDay(raw: unknown): string {
  const today = todayShanghai();
  if (typeof raw !== "string" || !isDateStr(raw)) return today;
  const diff = Math.abs(Date.parse(raw) - Date.parse(today)) / 86400000;
  return diff <= 1 ? raw : today;
}

export function calcStreak(
  dates: Iterable<string>,
  today = todayShanghai()
): number {
  const set = dates instanceof Set ? dates : new Set(dates);
  let cursor = today;
  if (!set.has(cursor)) cursor = addDaysStr(cursor, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDaysStr(cursor, -1);
  }
  return streak;
}
