import { sql, withSqlTransaction } from "./db";
import { calcStreak, todayShanghai } from "@/utils/practiceDate";
import {
  GUITAR_DAY_SECONDS,
  clampSessionByElapsed,
  isGuitarDayComplete,
} from "@/utils/guitarDay";
import { isOnNeck, noteAt, positionsForNote } from "@/utils/fretboard";
import { samePitch } from "@/utils/pitch";

export type SessionRow = {
  practiced_on: string;
  seconds: number;
  updated_at?: string | null;
};

export type ScaleLogRow = {
  id: number;
  practiced_on: string;
  bpm: number;
  clean: boolean;
  created_at: string;
};

export type FretAttemptRow = {
  id: number;
  practiced_on: string;
  direction: string;
  string_index: number | null;
  fret: number | null;
  prompt: string;
  answer: string;
  correct: boolean;
  reaction_ms: number;
  created_at: string;
};

export type FretDirectionStats = {
  attempts: number;
  correct: number;
  accuracy: number | null;
  medianMs: number | null;
  slowest: { label: string; medianMs: number } | null;
};

export type FretStats = {
  attempts: number;
  correct: number;
  accuracy: number | null;
  medianMs: number | null;
  slowest: { label: string; medianMs: number } | null;
  name: FretDirectionStats;
  find: FretDirectionStats;
};

function spotLabel(row: FretAttemptRow): string {
  if (
    row.direction === "name" &&
    row.string_index !== null &&
    row.fret !== null
  ) {
    return `${6 - row.string_index}弦${row.fret}品`;
  }
  if (row.direction === "find") {
    const asked = /^([0-5]):/.exec(row.prompt);
    const stringIndex = asked ? Number(asked[1]) : row.string_index;
    if (stringIndex === null) return row.prompt;
    return row.fret === null
      ? `${6 - stringIndex}弦`
      : `${6 - stringIndex}弦${row.fret}品`;
  }
  return row.prompt;
}

function slowestSpot(rows: FretAttemptRow[]) {
  const bySpot = new Map<string, number[]>();
  for (const row of rows) {
    const label = spotLabel(row);
    const list = bySpot.get(label) ?? [];
    list.push(row.reaction_ms);
    bySpot.set(label, list);
  }
  let slowest: { label: string; medianMs: number } | null = null;
  for (const [label, times] of bySpot) {
    const spotMedian = median(times);
    if (spotMedian === null) continue;
    if (!slowest || spotMedian > slowest.medianMs) {
      slowest = { label, medianMs: spotMedian };
    }
  }
  return slowest;
}

function directionStats(rows: FretAttemptRow[]): FretDirectionStats {
  const attempts = rows.length;
  const correct = rows.filter((row) => row.correct).length;
  return {
    attempts,
    correct,
    accuracy: attempts === 0 ? null : Math.round((correct / attempts) * 100),
    medianMs: median(rows.map((row) => row.reaction_ms)),
    slowest: slowestSpot(rows),
  };
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

export function summarizeFretAttempts(rows: FretAttemptRow[]): FretStats {
  const attempts = rows.length;
  const correct = rows.filter((row) => row.correct).length;
  const name = directionStats(rows.filter((row) => row.direction === "name"));
  const find = directionStats(rows.filter((row) => row.direction === "find"));
  const slowest =
    (name.slowest?.medianMs ?? -1) >= (find.slowest?.medianMs ?? -1)
      ? name.slowest
      : find.slowest;
  return {
    attempts,
    correct,
    accuracy: attempts === 0 ? null : Math.round((correct / attempts) * 100),
    medianMs: median(rows.map((row) => row.reaction_ms)),
    slowest,
    name,
    find,
  };
}

export async function getSession(userId: number, day: string) {
  const rows = await sql<SessionRow>(
    "select practiced_on, seconds, updated_at from practice_session where user_id = $1 and practiced_on = $2 limit 1",
    [userId, day]
  );
  return rows[0] ?? { practiced_on: day, seconds: 0, updated_at: null };
}

export async function addSessionSeconds(input: {
  userId: number;
  practicedOn: string;
  seconds: number;
  beatId: string;
}) {
  return withSqlTransaction(async (query) => {
    await query("select pg_advisory_xact_lock($1)", [input.userId]);

    const existingBeat = await query<{ seconds: number }>(
      "select seconds from practice_session_beat where user_id = $1 and beat_id = $2 limit 1",
      [input.userId, input.beatId]
    );
    if (existingBeat[0]) {
      const session = await readSession(query, input.userId, input.practicedOn);
      return {
        session,
        complete: isGuitarDayComplete(session.seconds),
        accepted: existingBeat[0].seconds,
      };
    }

    const current = await readSession(query, input.userId, input.practicedOn);
    const lastBeat = await query<{ created_at: string }>(
      `select created_at from practice_session_beat
       where user_id = $1 and practiced_on = $2
       order by created_at desc
       limit 1`,
      [input.userId, input.practicedOn]
    );
    const elapsed =
      lastBeat[0] == null
        ? null
        : (Date.now() - new Date(lastBeat[0].created_at).getTime()) / 1000;
    const accepted = clampSessionByElapsed(input.seconds, elapsed) ?? 0;
    if (accepted < 1) {
      return {
        session: current,
        complete: isGuitarDayComplete(current.seconds),
        accepted: 0,
      };
    }

    const inserted = await query<{ seconds: number }>(
      `insert into practice_session_beat (user_id, beat_id, practiced_on, seconds)
       values ($1, $2, $3, $4)
       on conflict (user_id, beat_id) do nothing
       returning seconds`,
      [input.userId, input.beatId, input.practicedOn, accepted]
    );
    if (!inserted[0]) {
      const stored = await query<{ seconds: number }>(
        "select seconds from practice_session_beat where user_id = $1 and beat_id = $2 limit 1",
        [input.userId, input.beatId]
      );
      const session = await readSession(query, input.userId, input.practicedOn);
      return {
        session,
        complete: isGuitarDayComplete(session.seconds),
        accepted: stored[0]?.seconds ?? 0,
      };
    }

    const rows = await query<SessionRow>(
      `insert into practice_session (user_id, practiced_on, seconds)
       values ($1, $2, $3)
       on conflict (user_id, practiced_on)
       do update set seconds = practice_session.seconds + excluded.seconds, updated_at = now()
       returning practiced_on, seconds, updated_at`,
      [input.userId, input.practicedOn, accepted]
    );
    const session = rows[0];
    return {
      session,
      complete: isGuitarDayComplete(session.seconds),
      accepted,
    };
  });
}

async function readSession(query: typeof sql, userId: number, day: string) {
  const rows = await query<SessionRow>(
    "select practiced_on, seconds, updated_at from practice_session where user_id = $1 and practiced_on = $2 limit 1",
    [userId, day]
  );
  return rows[0] ?? { practiced_on: day, seconds: 0, updated_at: null };
}

export async function logScale(input: {
  userId: number;
  practicedOn: string;
  bpm: number;
  clean: boolean;
}) {
  const rows = await sql<ScaleLogRow>(
    `insert into practice_scale_log (user_id, practiced_on, bpm, clean)
     values ($1, $2, $3, $4)
     returning id, practiced_on, bpm, clean, created_at`,
    [input.userId, input.practicedOn, input.bpm, input.clean]
  );
  return rows[0];
}

export function gradeFretAttempt(input: {
  direction: "name" | "find";
  stringIndex: number | null;
  fret: number | null;
  prompt: string;
  answer: string;
}): boolean {
  if (input.direction === "name") {
    if (
      input.stringIndex === null ||
      input.fret === null ||
      !isOnNeck(input.stringIndex, input.fret) ||
      input.prompt !== `${input.stringIndex}-${input.fret}`
    ) {
      return false;
    }
    return samePitch(noteAt(input.stringIndex, input.fret), input.answer);
  }
  const asked = /^([0-5]):(.+)$/.exec(input.prompt);
  const match = /^(\d)-(\d{1,2})$/.exec(input.answer);
  if (!asked || !match) return false;
  const askedString = Number(asked[1]);
  const stringIndex = Number(match[1]);
  const fret = Number(match[2]);
  if (stringIndex !== askedString || !isOnNeck(stringIndex, fret)) return false;
  return positionsForNote(asked[2]).some(
    (pos) => pos.string === stringIndex && pos.fret === fret
  );
}

export async function logFretAttempt(input: {
  userId: number;
  practicedOn: string;
  direction: "name" | "find";
  stringIndex: number | null;
  fret: number | null;
  prompt: string;
  answer: string;
  reactionMs: number;
}) {
  const correct = gradeFretAttempt(input);
  const rows = await sql<FretAttemptRow>(
    `insert into practice_fret_attempt
      (user_id, practiced_on, direction, string_index, fret, prompt, answer, correct, reaction_ms)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     returning id, practiced_on, direction, string_index, fret, prompt, answer, correct, reaction_ms, created_at`,
    [
      input.userId,
      input.practicedOn,
      input.direction,
      input.stringIndex,
      input.fret,
      input.prompt,
      input.answer,
      correct,
      input.reactionMs,
    ]
  );
  return rows[0];
}

export async function getDetect(userId: number, day: string) {
  const [session, scales, attempts] = await Promise.all([
    getSession(userId, day),
    sql<ScaleLogRow>(
      `select id, practiced_on, bpm, clean, created_at
       from practice_scale_log
       where user_id = $1 and practiced_on = $2
       order by created_at desc
       limit 8`,
      [userId, day]
    ),
    sql<FretAttemptRow>(
      `select id, practiced_on, direction, string_index, fret, prompt, answer, correct, reaction_ms, created_at
       from practice_fret_attempt
       where user_id = $1 and practiced_on = $2
       order by created_at desc`,
      [userId, day]
    ),
  ]);
  return {
    date: day,
    session,
    complete: isGuitarDayComplete(session.seconds),
    targetSeconds: GUITAR_DAY_SECONDS,
    scales,
    latestScale: scales[0] ?? null,
    lastCleanScale: await latestCleanScale(userId),
    fret: summarizeFretAttempts(attempts),
  };
}

async function latestCleanScale(userId: number) {
  const rows = await sql<ScaleLogRow>(
    `select id, practiced_on, bpm, clean, created_at
     from practice_scale_log
     where user_id = $1 and clean = true
     order by created_at desc
     limit 1`,
    [userId]
  );
  return rows[0] ?? null;
}

export async function listSessions(userId: number, start: string, end: string) {
  return sql<SessionRow>(
    `select practiced_on, seconds from practice_session
     where user_id = $1 and practiced_on >= $2 and practiced_on < $3
     order by practiced_on`,
    [userId, start, end]
  );
}

export async function completedSessionDates(userId: number) {
  const rows = await sql<{ practiced_on: string }>(
    "select practiced_on from practice_session where user_id = $1 and seconds >= $2",
    [userId, GUITAR_DAY_SECONDS]
  );
  return rows.map((row) => row.practiced_on);
}

export async function sessionStreak(userId: number, today = todayShanghai()) {
  const dates = await completedSessionDates(userId);
  return { days: dates.length, streak: calcStreak(dates, today), dates };
}
