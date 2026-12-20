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
import { PracticeRecorder } from "@/components/PracticeCheckin/PracticeRecorder";
import { RecordingPlayer } from "@/components/PracticeCheckin/RecordingPlayer";
import { localDateStr } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";
import {
  summarizeDay,
  visibleNote,
  type DayActivity,
} from "@/utils/practiceSummary";

const WEEK = ["一", "二", "三", "四", "五", "六", "日"];

const PRACTICE_LINKS = [
  { href: "/practice", label: "视唱练耳" },
  { href: "/chord", label: "和弦图" },
  { href: "/practice#rhythm", label: "节奏练习" },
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

type PlanData = {
  mode: string;
  summary: string;
  actions?: { label: string; href: string; primary?: boolean }[];
};

export default function Home() {
  const router = useRouter();
  const { user } = useSnapshot(appStore);
  const today = localDateStr();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [data, setData] = useState<MonthData | null>(null);
  const [plan, setPlan] = useState<PlanData | null>(null);
  const [note, setNote] = useState("");
  const [recorderMode, setRecorderMode] = useState<"video" | "audio" | null>(
    null
  );
  const loggedIn = Boolean(user?.name);

  const reload = useCallback(async () => {
    if (!loggedIn) return;
    const [monthData, planData] = await Promise.all([
      practiceGet<MonthData>(`calendar?month=${month}&day=${today}`),
      practiceGet<PlanData>(`plan?day=${today}`),
    ]);
    setData(monthData);
    setPlan(planData);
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
    if (!loggedIn) return;
    if (record === "1" || record === "video") setRecorderMode("video");
    if (record === "audio") setRecorderMode("audio");
  }, [router.query.record, loggedIn]);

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
  const monthDays = data?.checkins.length ?? 0;

  async function saveNote() {
    if (!selectedCheckin || selected !== today) return;
    try {
      await practicePost("note", { practicedOn: today, note });
      await reload();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "保存失败");
    }
  }

  function closeRecorder() {
    setRecorderMode(null);
    if (router.query.record) {
      router.replace("/", undefined, { shallow: true }).catch(() => undefined);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 pb-6 pt-5 md:max-w-5xl md:px-6 md:pt-6">
      <Head>
        <title>练习</title>
      </Head>

      {!loggedIn ? (
        <div className="mt-8 flex items-center gap-2">
          <LoginOrRegist buttonClassName="!h-8 !w-16 !px-0 text-sm" />
          <Link
            href="/regist"
            className="inline-flex h-8 w-16 items-center justify-center rounded-md border border-[#e6e5e0] bg-[#f2f1ed] text-sm text-[#26251e]"
          >
            注册
          </Link>
        </div>
      ) : (
        <div className="md:grid md:grid-cols-[minmax(0,1fr)_300px] md:items-start md:gap-8">
          <div>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm text-[#8a8880]">{today}</p>
                <h1 className="text-[26px] font-normal tracking-tight text-[#26251e]">
                  打卡 {data?.days ?? 0} 天
                </h1>
              </div>
              <p className="text-sm text-[#8a8880]">
                连续 {data?.streak ?? 0} ·{" "}
                {month === today.slice(0, 7) ? "本月" : month} {monthDays}
              </p>
            </div>

            <div className="mb-3 flex items-center justify-end gap-2">
              <button
                type="button"
                className="h-8 rounded-md border border-[#e6e5e0] px-3 text-sm text-[#26251e]"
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
                className="h-8 rounded-md border border-[#e6e5e0] px-3 text-sm text-[#26251e] disabled:text-[#b0aea6]"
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

            <div className="grid grid-cols-7 gap-px overflow-hidden rounded border border-[#e6e5e0] bg-[#e6e5e0]">
              {WEEK.map((label) => (
                <div
                  key={label}
                  className="bg-[#f2f1ed] py-2 text-center text-xs text-[#26251e]"
                >
                  {label}
                </div>
              ))}
              {cells.map((date, index) => {
                if (!date)
                  return (
                    <div
                      key={`blank-${index}`}
                      className="aspect-square w-full bg-[#f7f7f4] md:aspect-auto md:h-14"
                    />
                  );
                const practiced = checkinByDate.has(date);
                return (
                  <button
                    key={date}
                    disabled={date > today}
                    onClick={() => setSelected(date)}
                    className={`relative aspect-square w-full border-0 bg-[#f2f1ed] text-sm text-[#26251e] md:aspect-auto md:h-14 ${
                      date === selected
                        ? "ring-1 ring-inset ring-[#26251e]"
                        : ""
                    } ${date > today ? "text-[#c4c2ba]" : ""}`}
                  >
                    {Number(date.slice(8))}
                    {practiced && (
                      <span className="absolute bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[#f54e00]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 rounded border border-[#e6e5e0] bg-[#f2f1ed] p-3">
              <p className="text-sm text-[#26251e]">{selected.slice(5)}</p>
              {selectedCheckin ? (
                <>
                  <p className="mt-1 text-sm text-[#26251e]">
                    {summary.practiced.join(" · ") || "已练"}
                  </p>
                  <p className="mt-1 text-xs text-[#8a8880]">
                    {[
                      summary.exerciseCount > 0
                        ? `${summary.exerciseCount} 项练习`
                        : "",
                      summary.videoMinutes > 0
                        ? `录像 ${summary.videoMinutes} 分钟`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-sm text-[#b0aea6]">这天没有练习</p>
              )}
            </div>

            {selected === today && (
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  className="flex h-16 items-center justify-center rounded border border-[#e6e5e0] bg-[#f2f1ed] text-[#26251e]"
                  onClick={() => setRecorderMode("video")}
                >
                  录像
                </button>
                <button
                  type="button"
                  className="flex h-16 items-center justify-center rounded border border-[#e6e5e0] bg-[#f2f1ed] text-[#26251e]"
                  onClick={() => setRecorderMode("audio")}
                >
                  录音
                </button>
              </div>
            )}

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

            {selected === today && selectedCheckin && (
              <div className="mt-4 flex gap-2">
                <input
                  value={note}
                  maxLength={200}
                  placeholder="备注"
                  className="h-10 flex-1 rounded-md border border-[#e6e5e0] bg-[#f2f1ed] px-3 text-sm text-[#26251e] outline-none"
                  onChange={(event) => setNote(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void saveNote();
                  }}
                />
                <button
                  type="button"
                  className="h-10 rounded-md border border-[#e6e5e0] px-3 text-sm text-[#26251e]"
                  onClick={saveNote}
                >
                  保存
                </button>
              </div>
            )}

            <div className="mt-6 md:hidden">
              <div className="grid grid-cols-3 gap-2">
                {PRACTICE_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex h-11 items-center justify-center rounded-md border border-[#e6e5e0] bg-[#f2f1ed] text-sm text-[#26251e]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <aside className="mt-6 hidden md:mt-0 md:block">
            {plan && (
              <section className="rounded border border-[#e6e5e0] bg-[#f2f1ed] p-4">
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <h2 className="text-sm text-[#26251e]">接下来</h2>
                  {plan.mode !== "model" && (
                    <span className="text-xs text-[#8a8880]">
                      {plan.summary}
                    </span>
                  )}
                </div>
                <div className="grid gap-2">
                  {(plan.actions ?? []).map((action) => (
                    <Link
                      key={action.href + action.label}
                      href={action.href}
                      className={`flex h-11 items-center justify-center rounded-md text-sm ${
                        action.primary
                          ? "bg-[#26251e] text-[#f7f7f4]"
                          : "border border-[#e6e5e0] bg-[#f7f7f4] text-[#26251e]"
                      }`}
                    >
                      {action.label}
                    </Link>
                  ))}
                </div>
              </section>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              {PRACTICE_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex h-11 items-center justify-center rounded-md border border-[#e6e5e0] bg-[#f2f1ed] text-sm text-[#26251e]"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/metronome"
                className="flex h-11 items-center justify-center rounded-md border border-[#e6e5e0] bg-[#f2f1ed] text-sm text-[#26251e]"
              >
                节拍
              </Link>
              <Link
                href="/tuner"
                className="flex h-11 items-center justify-center rounded-md border border-[#e6e5e0] bg-[#f2f1ed] text-sm text-[#26251e]"
              >
                调音
              </Link>
            </div>
          </aside>
        </div>
      )}

      <PracticeRecorder
        open={recorderMode !== null}
        initialMode={recorderMode ?? "video"}
        onClose={closeRecorder}
        onUploaded={() => reload().catch(() => undefined)}
      />
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common", "user"])),
  },
});
