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
import { MobileBottomBar } from "@/components/MobileBottomBar";
import { localDateStr } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";
import type { DayActivity } from "@/utils/practiceSummary";

const WEEK = ["一", "二", "三", "四", "五", "六", "日"];

const TIER_STYLE = [
  "text-[#6f6d66]",
  "border border-solid border-[#e5e5e5] bg-[#f7f7f7] text-[#1a1a1a]",
  "border-0 bg-[#1a1a1a] font-medium text-white",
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

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d={
          dir === "left"
            ? "M10 3.5L5.5 8L10 12.5"
            : "M6 3.5L10.5 8L6 12.5"
        }
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Switcher({
  label,
  prevLabel,
  nextLabel,
  nextDisabled,
  onPrev,
  onNext,
}: {
  label: string;
  prevLabel: string;
  nextLabel: string;
  nextDisabled: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const btn =
    "flex h-7 w-6 items-center justify-center rounded-[7px] border-0 bg-transparent p-0 text-[#6f6d66] disabled:text-[#d1d5db]";
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label={prevLabel}
        className={btn}
        onClick={onPrev}
      >
        <Chevron dir="left" />
      </button>
      <span className="px-0.5 text-[17px] font-semibold tracking-tight text-[#1a1a1a] tabular-nums">
        {label}
      </span>
      <button
        type="button"
        aria-label={nextLabel}
        className={btn}
        disabled={nextDisabled}
        onClick={onNext}
      >
        <Chevron dir="right" />
      </button>
    </div>
  );
}

const MODULES = [
  {
    href: "/practice",
    label: "视唱练耳",
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M12.1 22.4V8.8" stroke="#1a1a1a" strokeWidth="1.75" strokeLinecap="round" />
        <path d="M24.7 19.8V6.2" stroke="#1a1a1a" strokeWidth="1.75" strokeLinecap="round" />
        <path d="M12.1 8.8L24.7 6.2" stroke="#1a1a1a" strokeWidth="3.0" strokeLinecap="round" />
        <ellipse cx="9.2" cy="23.1" rx="3.35" ry="2.35" transform="rotate(-18 9.2 23.1)" fill="#1a1a1a" />
        <ellipse cx="21.8" cy="20.5" rx="3.35" ry="2.35" transform="rotate(-18 21.8 20.5)" fill="#1a1a1a" />
      </svg>
    ),
  },
  {
    href: "/guitar-practice",
    label: "吉他指板",
    icon: (
      <svg width="40" height="32" viewBox="0 0 40 32" fill="none" aria-hidden="true">
        <path d="M13 6v20M21.5 6v20M30 6v20" stroke="#d4d4d4" strokeWidth="1.1" />
        <path d="M5 10h31.5M5 14h31.5M5 18h31.5M5 22h31.5" stroke="#b5b5b5" strokeWidth="1.0" strokeLinecap="round" />
        <path d="M5 6h31.5M5 26h31.5" stroke="#737373" strokeWidth="1.15" strokeLinecap="round" />
        <path d="M5 5.6v20.8" stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="25.75" cy="16" r="1.55" fill="#737373" />
      </svg>
    ),
  },
  {
    href: "/chord",
    label: "和弦图",
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M6 15.4h20M6 21.8h20M6 28.2h20" stroke="#d0d0d0" strokeWidth="1.1" />
        <path d="M10 9v19.2M14 9v19.2M18 9v19.2M22 9v19.2" stroke="#b5b5b5" strokeWidth="1.0" />
        <path d="M6 9v19.2M26 9v19.2" stroke="#737373" strokeWidth="1.15" strokeLinecap="round" />
        <path d="M5.6 9h20.8" stroke="#1a1a1a" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M4.7 3.4L7.3 6M7.3 3.4L4.7 6" stroke="#1a1a1a" strokeWidth="1.35" strokeLinecap="round" />
        <circle cx="14" cy="18.6" r="1.95" fill="#1a1a1a" />
        <circle cx="22" cy="12.4" r="1.95" fill="#1a1a1a" />
      </svg>
    ),
  },
  {
    href: "/practice#rhythm",
    label: "节奏练习",
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="4.8" y="14.5" width="2.4" height="11" rx="1.2" fill="#a3a3a3" />
        <rect x="9.8" y="7.5" width="2.4" height="18" rx="1.2" fill="#1a1a1a" />
        <rect x="14.8" y="13.5" width="2.4" height="12" rx="1.2" fill="#a3a3a3" />
        <rect x="19.8" y="5.5" width="2.4" height="20" rx="1.2" fill="#1a1a1a" />
        <rect x="24.8" y="11.5" width="2.4" height="14" rx="1.2" fill="#a3a3a3" />
      </svg>
    ),
  },
] as const;

export default function Home() {
  const router = useRouter();
  const { user } = useSnapshot(appStore);
  const today = localDateStr();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [data, setData] = useState<MonthData | null>(null);
  const visitedDayRef = useRef<string | null>(null);
  const loggedIn = Boolean(user?.name);
  const currentMonth = today.slice(0, 7);
  const currentYear = today.slice(0, 4);
  const year = month.slice(0, 4);
  const monthNum = Number(month.slice(5));

  const reload = useCallback(async () => {
    if (!loggedIn) return;
    const monthData = await practiceGet<MonthData>(
      `calendar?month=${month}&day=${today}`
    );
    setData(monthData);
  }, [loggedIn, month, today]);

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

  const goMonth = (next: string) => {
    if (next > currentMonth) return;
    setMonth(next);
    setSelected(next === currentMonth ? today : `${next}-01`);
  };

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
  const selectedRecordings = (data?.recordings ?? []).filter(
    (row) => row.practiced_on === selected
  );
  const recordedDates = new Set(
    (data?.recordings ?? [])
      .filter((row) => row.kind === "video")
      .map((row) => row.practiced_on)
  );

  return (
    <div className="mx-auto w-full max-w-[480px] bg-white px-6 pb-24 pt-[18px] text-[#1a1a1a] md:pb-10">
      <Head>
        <title>Daily Fret</title>
      </Head>

      {!loggedIn ? (
        <LoginGate description="记录每天的练习，看见自己的积累。" />
      ) : (
        <div>
          <div className="mb-3.5 flex items-center justify-between">
            <Switcher
              label={year}
              prevLabel="上一年"
              nextLabel="下一年"
              nextDisabled={year >= currentYear}
              onPrev={() => goMonth(shiftMonth(month, -12))}
              onNext={() => goMonth(shiftMonth(month, 12))}
            />
            <Switcher
              label={`${monthNum}月`}
              prevLabel="上个月"
              nextLabel="下个月"
              nextDisabled={month >= currentMonth}
              onPrev={() => goMonth(shiftMonth(month, -1))}
              onNext={() => goMonth(shiftMonth(month, 1))}
            />
          </div>

          <div
            className="mb-1.5 grid justify-between"
            style={{ gridTemplateColumns: "repeat(7, 34px)" }}
          >
            {WEEK.map((label) => (
              <div
                key={label}
                className="w-[34px] text-center text-xs leading-5 text-[#9ca3af]"
              >
                {label}
              </div>
            ))}
          </div>

          <div
            className="grid justify-between gap-y-[7px]"
            style={{ gridTemplateColumns: "repeat(7, 34px)" }}
          >
            {cells.map((date, index) => {
              if (!date)
                return <div key={`blank-${index}`} className="h-[34px] w-[34px]" />;
              const level = recordedDates.has(date)
                ? 2
                : checkinByDate.has(date)
                  ? 1
                  : 0;
              const future = date > today;
              return (
                <button
                  key={date}
                  type="button"
                  disabled={future}
                  aria-pressed={date === selected}
                  onClick={() => setSelected(date)}
                  className={`flex h-[34px] w-[34px] items-center justify-center rounded-lg p-0 text-[13px] tabular-nums transition-colors ${
                    level === 0 || future ? "border-0 bg-transparent" : ""
                  } ${future ? "text-[#d1d5db]" : TIER_STYLE[level]}`}
                >
                  {Number(date.slice(8))}
                </button>
              );
            })}
          </div>

          <div className="mb-0.5 mt-5 grid grid-cols-2 gap-2.5">
            {MODULES.map((mod) => (
              <Link
                key={mod.label}
                href={mod.href}
                className="flex h-[86px] flex-col items-center justify-center gap-1.5 rounded-[14px] bg-[#f7f7f7] text-[15px] font-medium text-[#1a1a1a] hover:text-[#1a1a1a]"
              >
                <span className="flex h-9 items-center justify-center">
                  {mod.icon}
                </span>
                <span>{mod.label}</span>
              </Link>
            ))}
          </div>

          <div className="mb-4 mt-4 h-px bg-[#ececec]" />

          <div className="mb-2.5 text-[15px] font-semibold tabular-nums text-[#1a1a1a]">
            {selected.slice(5)}
          </div>

          {selectedRecordings.length > 0 && (
            <div className="flex flex-wrap gap-2.5">
              {selectedRecordings.map((recording) => (
                <RecordingPlayer
                  key={recording.id}
                  id={recording.id}
                  kind={recording.kind}
                  title={recording.title}
                  durationSeconds={recording.duration_seconds}
                  variant="clip"
                />
              ))}
            </div>
          )}

          <MobileBottomBar />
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
