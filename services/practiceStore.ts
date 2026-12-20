import { sql } from "./db";
import { calcStreak, todayShanghai } from "@/utils/practiceDate";

export type CheckinRow = {
  id: number;
  user_id: number;
  practiced_on: string;
  minutes: number;
  note: string | null;
  source: string;
};

export type RecordingRow = {
  id: number;
  user_id: number;
  practiced_on: string;
  kind: string;
  title: string;
  mime: string;
  size: number;
  duration_seconds: number | null;
  storage_name: string;
  content?: Buffer | Uint8Array | null;
  created_at: string;
};

export type ActivityRow = {
  practiced_on: string;
  activity: string;
  seconds: number;
};

const RECORDING_COLUMNS =
  "id, user_id, practiced_on, kind, title, mime, size, duration_seconds, storage_name, created_at";

export async function getToday(userId: number, day: string) {
  const [checkins, recordings, activities] = await Promise.all([
    sql<CheckinRow>(
      "select * from practice_checkin where user_id = $1 and practiced_on = $2 limit 1",
      [userId, day]
    ),
    sql<RecordingRow>(
      `select ${RECORDING_COLUMNS} from practice_recording where user_id = $1 and practiced_on = $2 order by created_at desc`,
      [userId, day]
    ),
    sql<ActivityRow>(
      "select practiced_on, activity, seconds from practice_activity where user_id = $1 and practiced_on = $2",
      [userId, day]
    ),
  ]);
  return { date: day, checkin: checkins[0] ?? null, recordings, activities };
}

export async function getMonth(
  userId: number,
  month: string,
  today = todayShanghai()
) {
  const start = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const end = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const [checkins, recordings, activities, allDates] = await Promise.all([
    sql<CheckinRow>(
      "select * from practice_checkin where user_id = $1 and practiced_on >= $2 and practiced_on < $3 order by practiced_on",
      [userId, start, end]
    ),
    sql<RecordingRow>(
      `select ${RECORDING_COLUMNS} from practice_recording where user_id = $1 and practiced_on >= $2 and practiced_on < $3 order by created_at desc`,
      [userId, start, end]
    ),
    sql<ActivityRow>(
      "select practiced_on, activity, seconds from practice_activity where user_id = $1 and practiced_on >= $2 and practiced_on < $3",
      [userId, start, end]
    ),
    sql<{ practiced_on: string }>(
      "select practiced_on from practice_checkin where user_id = $1",
      [userId]
    ),
  ]);
  return {
    month,
    streak: calcStreak(
      allDates.map((row) => row.practiced_on),
      today
    ),
    days: allDates.length,
    checkins,
    recordings,
    activities,
  };
}

export async function upsertCheckin(input: {
  userId: number;
  practicedOn: string;
  minutes: number;
  note: string | null;
  source: string;
  keepExistingNote?: boolean;
}) {
  const existing = await sql<CheckinRow>(
    "select * from practice_checkin where user_id = $1 and practiced_on = $2 limit 1",
    [input.userId, input.practicedOn]
  );
  const current = existing[0];
  if (!current) {
    const rows = await sql<CheckinRow>(
      `insert into practice_checkin (user_id, practiced_on, minutes, note, source)
       values ($1, $2, $3, $4, $5)
       returning *`,
      [input.userId, input.practicedOn, input.minutes, input.note, input.source]
    );
    return rows[0];
  }

  const minutes = Math.max(current.minutes, input.minutes);
  const source = current.source === input.source ? current.source : "mixed";
  const note = input.keepExistingNote
    ? current.note || input.note
    : (input.note ?? current.note);
  const rows = await sql<CheckinRow>(
    `update practice_checkin
     set minutes = $3, note = $4, source = $5, updated_at = now()
     where user_id = $1 and practiced_on = $2
     returning *`,
    [input.userId, input.practicedOn, minutes, note, source]
  );
  return rows[0];
}

export async function updateCheckinNote(input: {
  userId: number;
  practicedOn: string;
  note: string | null;
}) {
  const rows = await sql<CheckinRow>(
    `update practice_checkin
     set note = $3, updated_at = now()
     where user_id = $1 and practiced_on = $2
     returning *`,
    [input.userId, input.practicedOn, input.note]
  );
  return rows[0] ?? null;
}

export async function addActivity(input: {
  userId: number;
  practicedOn: string;
  activity: string;
  seconds: number;
}) {
  await sql(
    `insert into practice_activity (user_id, practiced_on, activity, seconds)
     values ($1, $2, $3, $4)
     on conflict (user_id, practiced_on, activity)
     do update set seconds = practice_activity.seconds + excluded.seconds, updated_at = now()`,
    [input.userId, input.practicedOn, input.activity, input.seconds]
  );
  const totals = await sql<{ seconds: number }>(
    "select coalesce(sum(seconds), 0)::int as seconds from practice_activity where user_id = $1 and practiced_on = $2",
    [input.userId, input.practicedOn]
  );
  return totals[0]?.seconds ?? 0;
}

export async function insertRecording(input: {
  userId: number;
  practicedOn: string;
  kind: string;
  title: string;
  mime: string;
  size: number;
  durationSeconds: number | null;
  storageName: string;
  content: Buffer;
}) {
  const rows = await sql<RecordingRow>(
    `insert into practice_recording
      (user_id, practiced_on, kind, title, mime, size, duration_seconds, storage_name, content)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     returning ${RECORDING_COLUMNS}`,
    [
      input.userId,
      input.practicedOn,
      input.kind,
      input.title,
      input.mime,
      input.size,
      input.durationSeconds,
      input.storageName,
      input.content,
    ]
  );
  return rows[0];
}

export async function getRecording(userId: number, id: number) {
  const rows = await sql<RecordingRow>(
    `select ${RECORDING_COLUMNS}, content from practice_recording where id = $1 and user_id = $2 limit 1`,
    [id, userId]
  );
  return rows[0] ?? null;
}

export async function recentHistory(userId: number) {
  const [checkins, recordings, activities] = await Promise.all([
    sql<CheckinRow>(
      "select * from practice_checkin where user_id = $1 order by practiced_on desc limit 14",
      [userId]
    ),
    sql<RecordingRow>(
      `select ${RECORDING_COLUMNS} from practice_recording where user_id = $1 order by practiced_on desc, created_at desc limit 30`,
      [userId]
    ),
    sql<ActivityRow>(
      "select practiced_on, activity, seconds from practice_activity where user_id = $1 order by practiced_on desc limit 60",
      [userId]
    ),
  ]);
  return { checkins, recordings, activities };
}
