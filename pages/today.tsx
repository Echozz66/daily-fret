import { Button, Input, message } from "antd";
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

type TodayData = {
  date: string;
  checkin: { minutes: number; note: string | null; source: string } | null;
  recordings: { id: number; kind: string; title: string }[];
};

type PlanData = {
  mode: string;
  summary: string;
  actions?: { label: string; href: string; primary?: boolean }[];
};

const PRACTICE_LINKS = [
  { href: "/practice", label: "练耳" },
  { href: "/chord", label: "和弦" },
  { href: "/post/basic/a-song", label: "教程" },
  { href: "/practice#rhythm", label: "节奏" },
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
    setNote(todayData.checkin?.note ?? "");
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
  const planBlock = (
    <>
      {plan && (
        <section className="rounded-2xl bg-stone-50 p-4">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-base font-medium">接下来</h2>
            {plan.mode !== "model" && (
              <span className="text-sm text-stone-500">{plan.summary}</span>
            )}
          </div>
          {plan.mode === "model" && plan.summary && (
            <p className="mb-3 text-sm leading-6 text-stone-700">
              {plan.summary}
            </p>
          )}
          <div className="grid gap-2">
            {(plan.actions ?? []).map((action) => (
              <Link
                key={action.href + action.label}
                href={action.href}
                className={`flex h-12 items-center justify-center rounded-xl text-sm ${
                  action.primary
                    ? "bg-stone-900 text-white"
                    : "border border-stone-200 bg-white"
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
            className="flex h-11 items-center justify-center rounded-xl border border-stone-200 text-sm"
          >
            {item.label}
          </Link>
        ))}
      </div>
      <div className="mt-3 hidden gap-2 md:grid md:grid-cols-2">
        <Link
          href="/metronome"
          className="flex h-11 items-center justify-center rounded-xl border border-stone-200 text-sm"
        >
          节拍
        </Link>
        <Link
          href="/tuner"
          className="flex h-11 items-center justify-center rounded-xl border border-stone-200 text-sm"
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
        <title>今日练习</title>
      </Head>

      {!loggedIn ? (
        <div className="mx-auto mt-10 flex max-w-sm gap-2">
          <LoginOrRegist />
          <Link href="/regist" className="flex-1">
            <Button block className="h-11">
              注册
            </Button>
          </Link>
        </div>
      ) : (
        <div className="md:grid md:grid-cols-[minmax(0,1fr)_300px] md:items-start md:gap-8">
          <div>
            <div className="mb-5 flex items-end justify-between">
              <div>
                <p className="text-sm text-stone-500">{localDateStr(now)}</p>
                <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
                  {now.getMonth() + 1}月{now.getDate()}日
                </h1>
              </div>
              <div className="flex items-center gap-2 pb-1">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 ${
                    checked
                      ? "border-stone-900 bg-stone-900 text-white"
                      : "border-stone-300 text-transparent"
                  }`}
                  aria-label={checked ? "已练" : "未练"}
                >
                  ✓
                </span>
                <span className="text-sm text-stone-600">
                  {checked ? `${today?.checkin?.minutes ?? 1} 分钟` : "未练"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                className="flex h-24 flex-col items-center justify-center rounded-2xl bg-stone-900 text-white md:h-28"
                onClick={() => setRecorderMode("video")}
              >
                <span className="text-lg">录像</span>
              </button>
              <button
                type="button"
                className="flex h-24 flex-col items-center justify-center rounded-2xl border border-stone-300 text-stone-900 md:h-28"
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
                />
              </div>
            ))}

            {checked && (
              <div className="mt-4 flex gap-2">
                <Input
                  value={note}
                  maxLength={200}
                  placeholder="备注"
                  onChange={(event) => setNote(event.target.value)}
                  onPressEnter={saveNote}
                />
                <Button className="h-10" onClick={saveNote}>
                  保存
                </Button>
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
