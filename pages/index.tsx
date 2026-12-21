import { message } from "antd";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { LoginOrRegist } from "@/components/LoginOrRegist";
import { useSharedGuitarSession } from "@/hooks/GuitarSessionContext";
import { RecordingPlayer } from "@/components/PracticeCheckin/RecordingPlayer";
import { todayShanghai } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";
import { apiState } from "@/services/state";
import {
  formatClock,
  formatRemain,
  summarizeDay,
  visibleNote,
  type DayActivity,
} from "@/utils/practiceSummary";

const WEEK = ["一", "二", "三", "四", "五", "六", "日"];

const PRACTICE_LINKS = [
  { href: "/session", label: "练琴" },
  { href: "/session#fretboard", label: "指板" },
  { href: "/practice", label: "视唱练耳" },
  { href: "/chord", label: "和弦图" },
  { href: "/practice#rhythm", label: "节奏练习" },
  { href: "/record", label: "录制" },
  { href: "/tools", label: "节拍调音" },
  { href: "/setting", label: "设置" },
] as const;

const HEAT = [
  "bg-[#e7e5de] text-[#26251e]",
  "bg-[#f6d5c8] text-[#26251e]",
  "bg-[#f0b199] text-[#26251e]",
  "bg-[#f54e00] text-[#f7f7f4]",
  "bg-[#c43c00] text-[#f7f7f4]",
] as const;

function heatLevel(minutes: number) {
  if (minutes <= 0) return 0;
  if (minutes < 5) return 1;
  if (minutes < 15) return 2;
  if (minutes < 30) return 3;
  return 4;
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
  sessions: { practiced_on: string; seconds: number }[];
};

type DetectData = {
  session: { seconds: number };
  complete: boolean;
  latestScale: { bpm: number; clean: boolean } | null;
  lastCleanScale: { bpm: number } | null;
  fret: {
    attempts: number;
    accuracy: number | null;
    medianMs: number | null;
    slowest: { label: string; medianMs: number } | null;
    name: {
      attempts: number;
      accuracy: number | null;
      medianMs: number | null;
    };
    find: {
      attempts: number;
      accuracy: number | null;
      medianMs: number | null;
    };
  };
};

function fretSummary(fret: DetectData["fret"] | undefined) {
  if (!fret || fret.attempts === 0) return "";
  const part = (
    label: string,
    stats: {
      attempts: number;
      accuracy: number | null;
      medianMs: number | null;
    }
  ) => {
    if (!stats.attempts) return "";
    return [
      `${label} ${stats.accuracy ?? 0}%`,
      stats.medianMs !== null ? `${(stats.medianMs / 1000).toFixed(1)} 秒` : "",
    ]
      .filter(Boolean)
      .join(" ");
  };
  return [part("说音名", fret.name), part("找位置", fret.find)]
    .filter(Boolean)
    .join(" · ");
}

function TodayPractice({ detect }: { detect: DetectData | null }) {
  const live = useSharedGuitarSession();
  const seconds = Math.max(detect?.session.seconds ?? 0, live.seconds);
  const started = seconds > 0;
  const complete = Boolean(detect?.complete || live.complete);
  return (
    <section>
      <p className="text-sm leading-6 text-[#26251e]">
        {complete
          ? `已满 10 分钟 · ${formatClock(seconds)}`
          : started
            ? `已练 ${formatClock(seconds)} · 还差 ${formatRemain(seconds)}`
            : "满 10 分钟算今天练过"}
      </p>
      <p className="mt-1 text-xs text-[#8a8880]">
        {[
          detect?.latestScale
            ? `C大调 ${detect.latestScale.bpm} · ${
                detect.latestScale.clean ? "干净" : "有杂音"
              }`
            : detect?.lastCleanScale
              ? `上次干净 ${detect.lastCleanScale.bpm}`
              : "",
          fretSummary(detect?.fret),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <Link
        href="/session"
        className="mt-3 flex h-11 items-center justify-center rounded-full bg-[#26251e] text-sm text-[#f7f7f4]"
      >
        {started ? "继续练琴" : "开始练琴"}
      </Link>
    </section>
  );
}

export default function Home() {
  const router = useRouter();
  const { user } = useSnapshot(appStore);
  const today = todayShanghai();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [data, setData] = useState<MonthData | null>(null);
  const [detect, setDetect] = useState<DetectData | null>(null);
  const [dayDetect, setDayDetect] = useState<DetectData | null>(null);
  const [note, setNote] = useState("");
  const loggedIn = Boolean(user?.name);
  const live = useSharedGuitarSession();

  const reload = useCallback(async () => {
    if (!loggedIn) return;
    if (!apiState.authToken) throw new Error("WAIT_AUTH");
    const [monthData, todayDetect, selectedDetect] = await Promise.all([
      practiceGet<MonthData>(`calendar?month=${month}&day=${today}`),
      practiceGet<DetectData>(`detect?day=${today}`),
      practiceGet<DetectData>(`detect?day=${selected}`),
    ]);
    setData(monthData);
    setDetect(todayDetect);
    setDayDetect(selectedDetect);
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
    const settle = window.setTimeout(() => {
      reload().catch(() => undefined);
    }, 700);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(settle);
    };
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
  const selectedSeconds =
    selected === today
      ? Math.max(dayDetect?.session.seconds ?? 0, live.seconds)
      : (dayDetect?.session.seconds ?? 0);
  const selectedComplete =
    selected === today
      ? Boolean(dayDetect?.complete || live.complete)
      : Boolean(dayDetect?.complete);
  const summary = summarizeDay(selectedActivities, selectedRecordings);
  const monthDays = (data?.sessions ?? []).filter(
    (row) => row.seconds >= 600
  ).length;
  const minutesByDate = new Map<string, number>();
  for (const row of data?.sessions ?? []) {
    minutesByDate.set(
      row.practiced_on,
      row.seconds > 0 ? Math.max(1, Math.round(row.seconds / 60)) : 0
    );
  }

  async function saveNote() {
    if (selected !== today || selectedSeconds <= 0) return;
    try {
      await live.flush();
      await practicePost("note", { practicedOn: today, note });
      await reload();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "保存失败");
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 pb-6 pt-5 md:max-w-5xl md:px-6 md:pt-6">
      <Head>
        <title>练琴打卡</title>
      </Head>

      {!loggedIn ? (
        <div className="mt-8 flex items-center gap-2">
          <LoginOrRegist buttonClassName="!h-11 !w-16 !px-0 text-sm" />
          <Link
            href="/regist"
            className="inline-flex h-11 w-16 items-center justify-center rounded-full border border-[#e6e5e0] bg-[#f2f1ed] text-sm text-[#26251e]"
          >
            注册
          </Link>
        </div>
      ) : (
        <div className="md:grid md:grid-cols-[minmax(0,420px)_minmax(260px,1fr)] md:items-start md:gap-8">
          <div>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm text-[#8a8880]">{today}</p>
                <h1 className="page-title text-[26px] tracking-tight text-[#26251e]">
                  今天练琴
                </h1>
              </div>
              <p className="text-sm text-[#8a8880]">
                {Math.max(detect?.session.seconds ?? 0, live.seconds) > 0 &&
                (data?.days ?? 0) === 0
                  ? `今天 ${formatClock(
                      Math.max(detect?.session.seconds ?? 0, live.seconds)
                    )}`
                  : `${data?.days ?? 0} 天 · 连续 ${data?.streak ?? 0} · ${
                      month === today.slice(0, 7) ? "本月" : month
                    } ${monthDays}`}
              </p>
            </div>

            <div className="mb-6 border-t border-[#e6e5e0] pt-4 md:hidden">
              <TodayPractice detect={detect} />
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
                  setSelected(
                    next === today.slice(0, 7) ? today : `${next}-01`
                  );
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
                    className={`aspect-square w-full rounded-md border-0 text-sm ${HEAT[level]} ${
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
              {selectedSeconds > 0 ||
              selectedRecordings.length > 0 ||
              selectedActivities.length > 0 ? (
                <>
                  <p className="mt-1 text-sm text-[#26251e]">
                    {selectedSeconds > 0
                      ? `练琴 ${formatClock(selectedSeconds)}${
                          selectedComplete ? " · 已满 10 分钟" : ""
                        }`
                      : "这天没有满 10 分钟练琴"}
                  </p>
                  <p className="mt-1 text-xs text-[#8a8880]">
                    {[
                      dayDetect?.latestScale
                        ? `C大调 ${dayDetect.latestScale.bpm}`
                        : "",
                      fretSummary(dayDetect?.fret),
                      summary.practiced.join(" · "),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-sm text-[#b0aea6]">这天没有练习</p>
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

            {selected === today && selectedSeconds > 0 && (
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
                  onClick={saveNote}
                >
                  保存
                </button>
              </div>
            )}

            <div className="mt-6 md:hidden">
              <div className="grid grid-cols-2 gap-2">
                {PRACTICE_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex h-12 items-center justify-center rounded-2xl bg-[#f2f1ed] text-sm text-[#26251e]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <aside className="mt-6 hidden md:mt-0 md:block">
            <TodayPractice detect={detect} />
          </aside>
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
