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

export function buildHistoryPlan(input: {
  today: string;
  checkins: PlanCheckin[];
  recordings: PlanRecording[];
  activities: PlanActivity[];
}): HistoryPlan {
  const recent = [...input.checkins].sort((a, b) =>
    b.practicedOn.localeCompare(a.practicedOn)
  );
  const practicedToday = recent.some(
    (row) =>
      row.practicedOn === input.today &&
      (row.source === "guitar" || row.source === "mixed")
  );
  const totalMinutes = recent.reduce((sum, row) => sum + row.minutes, 0);

  const actions: PlanAction[] = [];
  if (!practicedToday) {
    actions.push({ label: "开始练琴", href: "/session", primary: true });
    actions.push({ label: "指板", href: "/session#fretboard" });
  } else {
    actions.push({ label: "继续练琴", href: "/session", primary: true });
    actions.push({ label: "指板", href: "/session#fretboard" });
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
