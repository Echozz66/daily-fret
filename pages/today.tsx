import { message } from "antd";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useCallback, useEffect, useState } from "react";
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

type TodayData = {
  date: string;
  checkin: { minutes: number; note: string | null; source: string } | null;
  recordings: {
    id: number;
    kind: string;
    title: string;
    duration_seconds: number | null;
  }[];
  activities: DayActivity[];
};

type PlanData = {
  mode: string;
  summary: string;
  actions?: { label: string; href: string; primary?: boolean }[];
};

const PRACTICE_LINKS = [
  { href: "/practice", label: "视唱练耳" },
  { href: "/chord", label: "和弦图" },
  { href: "/post/basic/a-song", label: "乐理课" },
  { href: "/practice#rhythm", label: "节奏练习" },
] as const;

export default function TodayPage() {
  const router = useRouter();
  const { user } = useSnapshot(appStore);
  const [today, setToday] = useState<TodayData | null>(null);
  const [plan, setPlan] = useState<PlanData | null>(null);
  const [note, setNote] = useState("");
  const [recorderMode, setRecorderMode] = useState<"video" | "audio" | null>(
    null
  );
  const loggedIn = Boolean(user?.name);

  const reload = useCallback(async () => {
    if (!loggedIn) return;
    const day = localDateStr();
    const [todayData, planData] = await Promise.all([
      practiceGet<TodayData>(`today?day=${day}`),
      practiceGet<PlanData>(`plan?day=${day}`),
    ]);
    setToday(todayData);
    setPlan(planData);
    setNote(visibleNote(todayData.checkin?.note));
  }, [loggedIn]);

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

  const now = new Date();
  const checked = Boolean(today?.checkin);
  const summary = summarizeDay(
    today?.activities ?? [],
    today?.recordings ?? []
  );
  const planBlock = (
    <>
      {plan && (
        <section className="rounded-lg border border-[#e6e5e0] bg-[#f2f1ed] p-4">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-sm text-[#26251e]">接下来</h2>
            {plan.mode !== "model" && (
              <span className="text-xs text-[#8a8880]">{plan.summary}</span>
            )}
          </div>
          {plan.mode === "model" && plan.summary && (
            <p className="mb-3 text-sm leading-6 text-[#26251e]">
              {plan.summary}
            </p>
          )}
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
      <div className="mt-3 grid grid-cols-4 gap-2 md:grid-cols-2">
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
      <div className="mt-3 hidden gap-2 md:grid md:grid-cols-2">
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
    </>
  );

  async function saveNote() {
    if (!today?.checkin) return;
    try {
      await practicePost("note", { practicedOn: localDateStr(), note });
      await reload();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "保存失败");
    }
  }

  function closeRecorder() {
    setRecorderMode(null);
    if (router.query.record) {
      router
        .replace("/today", undefined, { shallow: true })
        .catch(() => undefined);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 pb-6 pt-5 md:max-w-5xl md:px-6 md:pt-6">
      <Head>
        <title>打卡</title>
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
            <div className="mb-5 flex items-end justify-between gap-3">
              <div>
                <p className="text-sm text-[#8a8880]">{localDateStr(now)}</p>
                <h1 className="text-[26px] font-normal tracking-tight text-[#26251e] md:text-4xl">
                  {now.getMonth() + 1}月{now.getDate()}日
                </h1>
              </div>
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-md border ${
                  checked
                    ? "border-[#f54e00] bg-[#f7f7f4] text-[#f54e00]"
                    : "border-[#e6e5e0] text-transparent"
                }`}
                aria-label={checked ? "已练" : "未练"}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
                  <path
                    d="M3.5 8.2 6.4 11 12.5 4.8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            {checked && (
              <p className="mb-4 text-sm text-[#8a8880]">
                {summary.practiced.join(" · ") || "已练"}
                {summary.exerciseCount > 0
                  ? ` · ${summary.exerciseCount} 项练习`
                  : ""}
                {summary.videoMinutes > 0
                  ? ` · 录像 ${summary.videoMinutes} 分钟`
                  : ""}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                className="flex h-24 flex-col items-center justify-center rounded-lg border border-[#e6e5e0] bg-[#f2f1ed] text-[#26251e] md:h-28"
                onClick={() => setRecorderMode("video")}
              >
                <span className="text-lg">录像</span>
              </button>
              <button
                type="button"
                className="flex h-24 flex-col items-center justify-center rounded-lg border border-[#e6e5e0] bg-[#f2f1ed] text-[#26251e] md:h-28"
                onClick={() => setRecorderMode("audio")}
              >
                <span className="text-lg">录音</span>
              </button>
            </div>

            <div className="mt-6 md:hidden">{planBlock}</div>

            {today?.recordings.map((recording) => (
              <div key={recording.id} className="mt-4">
                <RecordingPlayer
                  id={recording.id}
                  kind={recording.kind}
                  title={recording.title}
                  durationSeconds={recording.duration_seconds}
                />
              </div>
            ))}

            {checked && (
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
          </div>

          <aside className="mt-6 hidden md:mt-0 md:block">{planBlock}</aside>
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
