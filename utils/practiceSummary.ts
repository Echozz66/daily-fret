const ACTIVITY_LABEL: Record<string, string> = {
  tutorial: "乐理课",
  ear: "视唱练耳",
  chord: "和弦图",
  fretboard: "吉他指板",
  rhythm: "节奏练习",
};

const AUTO_NOTES = new Set(["乐理或练耳", "录像打卡", "录音打卡", "练琴"]);

export type DayActivity = { activity: string; seconds: number };
export type DayRecording = {
  kind: string;
  duration_seconds: number | null;
};

export function summarizeDay(
  activities: DayActivity[],
  recordings: DayRecording[]
) {
  const practiced = activities
    .filter((row) => row.seconds > 0 && ACTIVITY_LABEL[row.activity])
    .map((row) => ACTIVITY_LABEL[row.activity]);
  const videos = recordings.filter((row) => row.kind === "video");
  const audios = recordings.filter((row) => row.kind === "audio");
  if (videos.length) practiced.push("录像");
  if (audios.length) practiced.push("录音");

  const videoSeconds = videos.reduce(
    (sum, row) => sum + (row.duration_seconds ?? 0),
    0
  );
  const videoMinutes =
    videos.length === 0 ? 0 : Math.max(1, Math.round(videoSeconds / 60));

  return {
    practiced,
    exerciseCount: activities.filter((row) => row.seconds > 0).length,
    videoMinutes,
  };
}

export function visibleNote(note: string | null | undefined) {
  const text = note?.trim() ?? "";
  if (!text || AUTO_NOTES.has(text)) return "";
  return text;
}

export function formatClock(totalSeconds: number) {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, totalSeconds) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = Math.floor(safe % 60);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatRemain(totalSeconds: number, targetSeconds = 600) {
  return formatClock(Math.max(0, targetSeconds - totalSeconds));
}
