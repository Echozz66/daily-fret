import { message } from "antd";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

const TIER_STYLE = [
  "border-0 bg-transparent text-[#a3a199]",
  "border-[1.5px] border-solid border-[#d4d3cd] bg-white text-[#1c1c1a]",
  "border-0 bg-[#1c1c1a] text-white",
] as const;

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
  const [note, setNote] = useState("");
  const visitedDayRef = useRef<string | null>(null);
  const loggedIn = Boolean(user?.name);

  const reload = useCallback(async () => {
    if (!loggedIn) return;
    const monthData = await practiceGet<MonthData>(
      `calendar?month=${month}&day=${today}`
    );
    setData(monthData);
    const selectedCheckin = monthData.checkins.find(
      (row) => row.practiced_on === selected
    );
    setNote(visibleNote(selectedCheckin?.note));
  }, [loggedIn, month, selected, today]);

  useEffect(() => {
    if (!loggedIn) return;
    let tries = 0;
    const syncOnce = async () => {
      if (visitedDayRef.current !== today) {
        await practicePost("checkin", { practicedOn: today });
        visitedDayRef.current = today;
      }
      await reload();
    };
    const timer = window.setInterval(() => {
      tries += 1;
      syncOnce()
        .then(() => window.clearInterval(timer))
        .catch(() => {
          if (tries >= 8) window.clearInterval(timer);
        });
    }, 400);
    syncOnce()
      .then(() => window.clearInterval(timer))
      .catch(() => undefined);
    return () => window.clearInterval(timer);
  }, [loggedIn, reload, today]);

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
  const recordedDates = new Set(
    (data?.recordings ?? [])
      .filter((row) => row.kind === "video")
      .map((row) => row.practiced_on)
  );

  async function saveNote() {
    if (!selectedCheckin) return;
    try {
      await practicePost("note", { practicedOn: selected, note });
      await reload();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "保存失败");
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 pb-24 pt-5 md:max-w-[420px] md:px-6 md:pb-8 md:pt-6">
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
              const level = recordedDates.has(date)
                ? 2
                : checkinByDate.has(date)
                  ? 1
                  : 0;
              return (
                <button
                  key={date}
                  disabled={date > today}
                  onClick={() => setSelected(date)}
                  className={`aspect-square w-full rounded-lg text-sm transition-colors ${TIER_STYLE[level]} ${
                    date === selected && level < 2
                      ? "border-[1.5px] border-solid border-[#1c1c1a] text-[#1c1c1a]"
                      : ""
                  } ${date > today ? "opacity-35" : ""}`}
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
                  {summary.practiced.join(" · ") ||
                    (selectedRecordings.some((row) => row.kind === "video")
                      ? "上传过视频"
                      : "打开过网站")}
                </p>
                {summary.videoMinutes > 0 && (
                  <p className="mt-1 text-xs text-[#8a8880]">
                    录像 {summary.videoMinutes} 分钟
                  </p>
                )}
              </>
            ) : (
              <p className="mt-1 text-sm text-[#b0aea6]">这天没打开过</p>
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

          <nav
            aria-label="底部工具栏"
            className="fixed bottom-0 left-0 right-0 z-20 grid h-16 grid-cols-3 items-center border-t border-[#e6e5e0] bg-[#f7f7f4]/95 px-3 pb-1 backdrop-blur md:hidden"
          >
            <Link
              href="/record"
              className="flex flex-col items-center justify-center gap-0.5 text-[#1c1c1a]"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-5 w-5"
              >
                <circle cx="12" cy="12" r="8" />
                <circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none" />
              </svg>
              <span className="text-[10px]">录制</span>
            </Link>
            <Link
              href="/metronome"
              className="flex flex-col items-center justify-center gap-0.5 text-[#6f6d66]"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="M6 20h12L14.5 4h-5L6 20z" />
                <path d="M12 16l4-7" />
              </svg>
              <span className="text-[10px]">节拍器</span>
            </Link>
            <Link
              href="/tuner"
              className="flex flex-col items-center justify-center gap-0.5 text-[#6f6d66]"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="M8 4v6a4 4 0 0 0 8 0V4" />
                <path d="M12 14v6" />
                <path d="M9 20h6" />
              </svg>
              <span className="text-[10px]">调音器</span>
            </Link>
          </nav>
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
