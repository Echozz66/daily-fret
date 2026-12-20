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

export type HistoryPlan = {
  mode: "history";
  modelNeeded: string;
  summary: string;
  today: string[];
  next: string[];
};

const ACTIVITY_LABEL: Record<string, string> = {
  tutorial: "教程",
  ear: "视唱练耳",
  chord: "和弦",
  fretboard: "指板",
  rhythm: "节奏",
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
  const last = recent[0];
  const theoryDays = recent.filter((row) => row.source === "theory").length;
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
  const weakest = [...activityTotals.entries()].sort((a, b) => a[1] - b[1])[0];

  const today: string[] = [];
  const next: string[] = [];

  if (recent.length === 0) {
    today.push("先做 10 分钟：打开视唱练耳里的音程辨认，做完一组即可。");
    today.push(
      "没有琴也可以。学完教程、练习或和弦，满大约 1 分钟就会自动记为今天打卡。"
    );
    next.push("有琴时，用调音器对一下空弦，再录一段 1 到 3 分钟的音频或视频。");
  } else if (!practicedToday) {
    today.push(
      last
        ? `上次练习是 ${last.practicedOn}，记了 ${last.minutes} 分钟。今天先做一段不超过 15 分钟的短练习。`
        : "今天还没打卡。先做一段短练习。"
    );
    if (theoryDays >= recordingDays) {
      today.push(
        "最近更多是乐理或练耳。今天可以继续音程或和弦；有琴再补一段录音。"
      );
    } else {
      today.push("最近有录音。今天先回看最近一段，再练同一内容 10 分钟。");
    }
    next.push("连续几天都练过之后，把单次时长从大约 10 分钟加到 20 分钟。");
  } else {
    today.push(
      "今天已经打卡。若还有时间，补一组还没练过的内容即可，不必再录。"
    );
    next.push("明天继续同一方向，先求连续，再加时长。");
  }

  if (weakest) {
    const label = ACTIVITY_LABEL[weakest[0]] ?? weakest[0];
    next.push(`记录里「${label}」停留最少，下一轮可以优先补这一块。`);
  } else {
    next.push("教程、视唱练耳、和弦和节奏都可以作为没带琴的一天。");
  }

  const summary =
    recent.length === 0
      ? "还没有打卡记录。下面的安排只根据空记录给出起步建议。"
      : `最近 ${recent.length} 天有打卡，合计 ${totalMinutes} 分钟，其中 ${recordingDays} 天有录音。`;

  return {
    mode: "history",
    modelNeeded:
      "当前没有可用的模型密钥。安排只根据已保存的打卡、时长、备注和录音信息生成。要让模型阅读这些记录并写出更具体的指导，需要配置 AI_API_KEY。它仍然不能直接听录音或给演奏打分。",
    summary,
    today,
    next,
  };
}
