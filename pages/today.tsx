import { Button, Card } from "antd";
import Head from "next/head";
import Link from "next/link";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useCallback, useEffect, useState } from "react";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { LoginOrRegist } from "@/components/LoginOrRegist";
import { PracticeRecorder } from "@/components/PracticeCheckin/PracticeRecorder";
import { RecordingPlayer } from "@/components/PracticeCheckin/RecordingPlayer";
import { localDateStr } from "@/utils/practiceDate";
import { practiceGet } from "@/utils/practiceApi";

type TodayData = {
  date: string;
  checkin: { minutes: number; note: string | null; source: string } | null;
  recordings: { id: number; kind: string; title: string }[];
};

type PlanData = {
  mode: string;
  modelNeeded: string;
  summary: string;
  today: string[];
  next: string[];
};

export default function TodayPage() {
  const { user } = useSnapshot(appStore);
  const [today, setToday] = useState<TodayData | null>(null);
  const [plan, setPlan] = useState<PlanData | null>(null);
  const [recorderOpen, setRecorderOpen] = useState(false);
  const loggedIn = Boolean(user?.name);

  const reload = useCallback(async () => {
    if (!loggedIn) return;
    const day = localDateStr();
    const [todayData, planData] = await Promise.all([
      practiceGet<TodayData>(`today?day=${day}`),
      practiceGet<PlanData>("plan"),
    ]);
    setToday(todayData);
    setPlan(planData);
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

  const now = new Date();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Head>
        <title>今日练习</title>
      </Head>
      <p className="text-sm text-gray-500">{localDateStr(now)}</p>
      <h1 className="mb-6 text-4xl font-bold">
        {now.getMonth() + 1}月{now.getDate()}日
      </h1>

      {!loggedIn ? (
        <Card>
          <p className="mb-4">登录后才能保存打卡、录音和练习安排。</p>
          <LoginOrRegist />
        </Card>
      ) : (
        <div className="space-y-6">
          <Card>
            {today?.checkin ? (
              <p>
                今天已练 · {today.checkin.minutes} 分钟
                {today.checkin.note ? ` · ${today.checkin.note}` : ""}
              </p>
            ) : (
              <p>
                今天还没打卡。录一段，或去做乐理、练耳、和弦，满大约 1
                分钟会自动记下。
              </p>
            )}
          </Card>

          <Button
            type="primary"
            size="large"
            block
            onClick={() => setRecorderOpen(true)}
          >
            {today?.recordings.length ? "再录一段" : "开始录制"}
          </Button>
          <p className="text-center text-xs text-gray-500">
            视频或音频都可以。录完就算今天打卡。
          </p>

          <div className="grid grid-cols-3 gap-3">
            <Link
              href="/calendar"
              className="border border-stone-200 p-4 text-center"
            >
              日历
            </Link>
            <Link
              href="/metronome"
              className="border border-stone-200 p-4 text-center"
            >
              节拍器
            </Link>
            <Link
              href="/tuner"
              className="border border-stone-200 p-4 text-center"
            >
              调音器
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Link
              href="/post/basic/a-song"
              className="border border-stone-200 p-3 text-center text-sm"
            >
              教程
            </Link>
            <Link
              href="/practice"
              className="border border-stone-200 p-3 text-center text-sm"
            >
              视唱练耳
            </Link>
            <Link
              href="/chord"
              className="border border-stone-200 p-3 text-center text-sm"
            >
              和弦
            </Link>
            <Link
              href="/practice#rhythm"
              className="border border-stone-200 p-3 text-center text-sm"
            >
              节奏
            </Link>
          </div>

          {today?.recordings.map((recording) => (
            <RecordingPlayer
              key={recording.id}
              id={recording.id}
              kind={recording.kind}
              title={recording.title}
            />
          ))}

          {plan && (
            <Card title="今天练什么">
              <p className="mb-3">{plan.summary}</p>
              {plan.today.map((line) => (
                <p key={line} className="mb-2">
                  {line}
                </p>
              ))}
              {plan.next.map((line) => (
                <p key={line} className="mb-2 text-gray-600">
                  {line}
                </p>
              ))}
              {plan.modelNeeded && (
                <p className="mt-3 text-sm text-gray-500">{plan.modelNeeded}</p>
              )}
            </Card>
          )}
        </div>
      )}

      <PracticeRecorder
        open={recorderOpen}
        onClose={() => setRecorderOpen(false)}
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
