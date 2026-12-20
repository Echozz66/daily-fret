export type PlanCheckin = {
  practicedOn: string;
  minutes: number;
  note: string | null;
  source: string;
};

export type PlanRecording = {
  practicedOn: string;
  kind: string;
  durationSeconds: number | null;
  title: string;
};

export type PlanActivity = {
  practicedOn: string;
  activity: string;
  seconds: number;
};

export type PlanAction = {
  label: string;
  href: string;
  primary?: boolean;
};

export type HistoryPlan = {
  mode: "history";
  modelNeeded: string;
  summary: string;
  actions: PlanAction[];
  today: string[];
  next: string[];
};

const ACTIVITY_HREF: Record<string, string> = {
  ear: "/practice",
  chord: "/chord",
  fretboard: "/guitar-practice",
  rhythm: "/practice#rhythm",
};

const ACTIVITY_LABEL: Record<string, string> = {
  tutorial: "乐理课",
  ear: "视唱练耳",
  chord: "和弦图",
  fretboard: "吉他指板",
  rhythm: "节奏练习",
};

export function buildHistoryPlan(input: {
  today: string;
  checkins: PlanCheckin[];
  recordings: PlanRecording[];
  activities: PlanActivity[];
}): HistoryPlan {
  const recent = [...input.checkins].sort((a, b) =>
    b.practicedOn.localeCompare(a.practicedOn)
  );
  const practicedToday = recent.some((row) => row.practicedOn === input.today);
  const recordingDays = new Set(input.recordings.map((row) => row.practicedOn))
    .size;
  const totalMinutes = recent.reduce((sum, row) => sum + row.minutes, 0);
  const activityTotals = new Map<string, number>();
  for (const row of input.activities) {
    activityTotals.set(
      row.activity,
      (activityTotals.get(row.activity) ?? 0) + row.seconds
    );
  }

  const actions: PlanAction[] = [];
  if (!practicedToday) {
    const ranked = [...activityTotals.entries()]
      .filter(([activity]) => ACTIVITY_HREF[activity])
      .sort((a, b) => a[1] - b[1]);
    const weakest = ranked.length >= 2 ? ranked[0]?.[0] : "ear";
    const key = weakest && ACTIVITY_HREF[weakest] ? weakest : "ear";
    actions.push({
      label: ACTIVITY_LABEL[key] ?? "视唱练耳",
      href: ACTIVITY_HREF[key] ?? "/practice",
      primary: true,
    });
    actions.push({ label: "调音", href: "/tuner" });
  } else if (recordingDays === 0) {
    actions.push({ label: "和弦图", href: "/chord", primary: true });
    actions.push({ label: "调音", href: "/tuner" });
  } else {
    actions.push({ label: "视唱练耳", href: "/practice" });
    actions.push({ label: "和弦图", href: "/chord" });
  }

  const summary =
    recent.length === 0
      ? "还没练过"
      : `${recent.length} 天 · ${totalMinutes} 分钟`;

  return {
    mode: "history",
    modelNeeded: "AI_API_KEY",
    summary,
    actions,
    today: actions.map((action) => action.label),
    next: [],
  };
}
