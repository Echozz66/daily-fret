import { message } from "antd";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { LoginGate } from "@/components/LoginGate";
import { RecordingPlayer } from "@/components/PracticeCheckin/RecordingPlayer";
import { localDateStr } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";
import {
  summarizeDay,
  visibleNote,
  type DayActivity,
} from "@/utils/practiceSummary";

const WEEK = ["一", "二", "三", "四", "五", "六", "日"];

const HEAT = [
  "bg-[#e7e5de] text-[#26251e]",
  "bg-[#e7e5de] text-[#26251e]",
] as const;

function heatLevel(minutes: number) {
  return minutes > 0 ? 1 : 0;
}

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

type MonthData = {
  streak: number;
  days: number;
  checkins: { practiced_on: string; minutes: number; note: string | null }[];
  recordings: {
    id: number;
    practiced_on: string;
    kind: string;
    title: string;
    duration_seconds: number | null;
  }[];
  activities: (DayActivity & { practiced_on: string })[];
};

export default function Home() {
  const router = useRouter();
  const { user } = useSnapshot(appStore);
  const today = localDateStr();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [data, setData] = useState<MonthData | null>(null);
  const [todayDone, setTodayDone] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const loggedIn = Boolean(user?.name);

  const reload = useCallback(async () => {
    if (!loggedIn) return;
    const [monthData, todayData] = await Promise.all([
      practiceGet<MonthData>(`calendar?month=${month}&day=${today}`),
      practiceGet<{ checkin: unknown }>(`today?day=${today}`),
    ]);
    setData(monthData);
    setTodayDone(Boolean(todayData.checkin));
    const selectedCheckin = monthData.checkins.find(
      (row) => row.practiced_on === selected
    );
    setNote(visibleNote(selectedCheckin?.note));
  }, [loggedIn, month, selected, today]);

  useEffect(() => {
    if (!loggedIn) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      reload()
        .then(() => window.clearInterval(timer))
        .catch(() => {
          if (tries >= 8) window.clearInterval(timer);
        });
    }, 400);
    reload().catch(() => undefined);
    return () => window.clearInterval(timer);
  }, [loggedIn, reload]);

  useEffect(() => {
    const record = router.query.record;
    if (record === "audio") {
      router.replace("/record?mode=audio").catch(() => undefined);
    } else if (record === "1" || record === "video") {
      router.replace("/record?mode=video").catch(() => undefined);
    }
  }, [router, router.query.record]);

  const cells = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const first = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const list: (string | null)[] = Array(first).fill(null);
    for (let d = 1; d <= days; d++)
      list.push(`${month}-${String(d).padStart(2, "0")}`);
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [month]);

  const checkinByDate = new Map(
    (data?.checkins ?? []).map((row) => [row.practiced_on, row])
  );
  const selectedCheckin = checkinByDate.get(selected);
  const selectedRecordings = (data?.recordings ?? []).filter(
    (row) => row.practiced_on === selected
  );
  const selectedActivities = (data?.activities ?? []).filter(
    (row) => row.practiced_on === selected
  );
  const summary = summarizeDay(selectedActivities, selectedRecordings);
  const minutesByDate = new Map<string, number>();
  for (const row of data?.checkins ?? []) {
    minutesByDate.set(row.practiced_on, Math.max(row.minutes, 1));
  }

  async function saveNote() {
    if (!selectedCheckin) return;
    try {
      await practicePost("note", { practicedOn: selected, note });
      await reload();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "保存失败");
    }
  }

  async function markDay(day: string) {
    if (saving) return;
    setSaving(true);
    try {
      await practicePost("checkin", { practicedOn: day });
      setSelected(day);
      await reload();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "没记上");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 pb-6 pt-5 md:max-w-[420px] md:px-6 md:pt-6">
      <Head>
        <title>Daily Fret</title>
      </Head>

      {!loggedIn ? (
        <LoginGate description="记录每天的练习，看见自己的积累。" />
      ) : (
        <div>
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-[#8a8880]">{today}</p>
              <h1 className="page-title text-[26px] tracking-tight text-[#26251e]">
                打卡 {data?.days ?? 0} 天
              </h1>
            </div>
            <Link href="/tools" className="pt-1 text-sm text-[#6f6d66]">
              工具
            </Link>
          </div>

          <div className="mb-6 flex gap-2">
            {todayDone ? (
              <p className="flex h-12 flex-1 items-center justify-center rounded-full bg-[#f2f1ed] text-sm text-[#26251e]">
                今天已记下
              </p>
            ) : (
              <button
                type="button"
                onClick={() => void markDay(today)}
                disabled={saving}
                className="h-12 flex-1 rounded-full bg-[#26251e] text-sm text-[#f7f7f4]"
              >
                记下今天
              </button>
            )}
            <Link
              href="/record"
              className="flex h-12 items-center justify-center rounded-full border border-[#e6e5e0] px-5 text-sm text-[#26251e]"
            >
              录一段
            </Link>
          </div>

          <div className="mb-3 flex items-center justify-end gap-2">
            <button
              type="button"
              className="h-8 rounded-full border border-[#e6e5e0] px-3 text-sm text-[#26251e]"
              onClick={() => {
                const next = shiftMonth(month, -1);
                setMonth(next);
                setSelected(`${next}-01`);
              }}
            >
              上月
            </button>
            <span className="min-w-16 text-center font-mono text-sm text-[#8a8880]">
              {month}
            </span>
            <button
              type="button"
              className="h-8 rounded-full border border-[#e6e5e0] px-3 text-sm text-[#26251e] disabled:text-[#b0aea6]"
              disabled={month >= today.slice(0, 7)}
              onClick={() => {
                const next = shiftMonth(month, 1);
                setMonth(next);
                setSelected(next === today.slice(0, 7) ? today : `${next}-01`);
              }}
            >
              下月
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {WEEK.map((label) => (
              <div
                key={label}
                className="py-1 text-center text-xs text-[#8a8880]"
              >
                {label}
              </div>
            ))}
            {cells.map((date, index) => {
              if (!date)
                return (
                  <div
                    key={`blank-${index}`}
                    className="aspect-square w-full"
                  />
                );
              const level = heatLevel(minutesByDate.get(date) ?? 0);
              return (
                <button
                  key={date}
                  disabled={date > today}
                  onClick={() => setSelected(date)}
                  className={`relative aspect-square w-full rounded-md border-0 text-sm ${HEAT[level]} ${
                    level > 0
                      ? "after:absolute after:bottom-[5px] after:left-1/2 after:h-[5px] after:w-[5px] after:-translate-x-1/2 after:rounded-full after:bg-[#26251e]"
                      : ""
                  } ${
                    date === selected
                      ? "ring-2 ring-[#26251e] ring-offset-1 ring-offset-[#f7f7f4]"
                      : ""
                  } ${date > today ? "opacity-40" : ""}`}
                >
                  {Number(date.slice(8))}
                </button>
              );
            })}
          </div>

          <div className="mt-5 border-t border-[#e6e5e0] pt-4">
            <p className="text-sm text-[#26251e]">{selected.slice(5)}</p>
            {selectedCheckin ? (
              <>
                <p className="mt-1 text-sm text-[#26251e]">
                  {summary.practiced.join(" · ") || "已记下"}
                </p>
                {summary.videoMinutes > 0 && (
                  <p className="mt-1 text-xs text-[#8a8880]">
                    录像 {summary.videoMinutes} 分钟
                  </p>
                )}
              </>
            ) : (
              <div className="mt-1 flex items-center justify-between gap-3">
                <p className="text-sm text-[#b0aea6]">这天没有记下</p>
                {selected < today && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void markDay(selected)}
                    className="h-8 rounded-full border border-[#e6e5e0] px-3 text-sm text-[#26251e] disabled:opacity-50"
                  >
                    补记这天
                  </button>
                )}
              </div>
            )}
          </div>

          {selectedRecordings.map((recording) => (
            <div key={recording.id} className="mt-4">
              <RecordingPlayer
                id={recording.id}
                kind={recording.kind}
                title={recording.title}
                durationSeconds={recording.duration_seconds}
              />
            </div>
          ))}

          {selectedCheckin && (
            <div className="mt-4 flex gap-2">
              <input
                value={note}
                maxLength={200}
                placeholder="备注"
                className="h-10 flex-1 rounded-full border border-[#e6e5e0] bg-[#f2f1ed] px-3 text-sm text-[#26251e] outline-none"
                onChange={(event) => setNote(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void saveNote();
                }}
              />
              <button
                type="button"
                className="h-10 rounded-full border border-[#e6e5e0] px-3 text-sm text-[#26251e]"
                onClick={() => void saveNote()}
              >
                保存
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common", "user"])),
  },
});
