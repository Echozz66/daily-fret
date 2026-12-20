import Head from "next/head";
import Link from "next/link";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useEffect, useState } from "react";
import { message } from "antd";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { LoginOrRegist } from "@/components/LoginOrRegist";
import { CMajorMap } from "@/components/PracticeSession/CMajorMap";
import { useSharedGuitarSession } from "@/hooks/GuitarSessionContext";
import { FretboardDetect } from "@/components/PracticeSession/FretboardDetect";
import { MAX_BPM, MIN_BPM, useMetronome } from "@/hooks/useMetronome";
import { formatClock } from "@/utils/practiceSummary";
import { todayShanghai } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";
import { apiState } from "@/services/state";

export default function SessionPage() {
  const { user } = useSnapshot(appStore);
  const loggedIn = Boolean(user?.name);
  const session = useSharedGuitarSession();
  const metro = useMetronome(80);
  const [clean, setClean] = useState(true);
  const [lastCleanBpm, setLastCleanBpm] = useState<number | null>(null);

  const metroPlaying = metro.playing;
  const stopMetro = metro.stop;
  useEffect(() => {
    if (!session.running && metroPlaying) stopMetro();
  }, [metroPlaying, session.running, stopMetro]);

  useEffect(() => {
    if (!loggedIn) return;
    let tries = 0;
    const load = () => {
      if (!apiState.authToken) return Promise.reject(new Error("WAIT_AUTH"));
      return practiceGet<{
        lastCleanScale: { bpm: number } | null;
      }>(`detect?day=${todayShanghai()}`).then((data) => {
        setLastCleanBpm(data.lastCleanScale?.bpm ?? null);
      });
    };
    const timer = window.setInterval(() => {
      tries += 1;
      load()
        .then(() => window.clearInterval(timer))
        .catch(() => {
          if (tries >= 8) window.clearInterval(timer);
        });
    }, 400);
    load().catch(() => undefined);
    return () => window.clearInterval(timer);
  }, [loggedIn]);

  async function saveScale() {
    try {
      await practicePost("scale", {
        bpm: metro.bpm,
        clean,
        practicedOn: todayShanghai(),
      });
      if (clean) setLastCleanBpm(metro.bpm);
      message.success("已记下");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "保存失败");
    }
  }

  return (
    <div className="mx-auto max-w-lg overflow-x-hidden px-4 pb-8 pt-5 md:max-w-3xl md:px-6">
      <Head>
        <title>练琴</title>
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
        <>
          <p className="text-sm text-[#8a8880]">
            {session.complete
              ? "可以停了 · 今天已满 10 分钟"
              : `已练 ${formatClock(session.seconds)} · 满 10 分钟算今天练过`}
          </p>
          <p className="page-title mt-1 font-mono text-6xl tracking-tight text-[#26251e]">
            {formatClock(session.seconds)}
          </p>
          {session.running ? (
            <p className="mt-2 text-xs text-[#8a8880]">
              {session.wakeOk ? "屏幕保持常亮" : "屏幕可能会灭"}
            </p>
          ) : session.seconds > 0 ? (
            <p className="mt-2 text-xs text-[#8a8880]">已暂停</p>
          ) : null}
          <button
            type="button"
            className="mt-5 h-12 w-full rounded-full bg-[#26251e] text-base text-[#f7f7f4]"
            onClick={() =>
              session.running ? session.pause() : session.start()
            }
          >
            {session.running ? "暂停" : session.seconds > 0 ? "继续" : "开始"}
          </button>

          <section className="mt-8 border-t border-[#e6e5e0] pt-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm text-[#8a8880]">节拍器</h2>
              <button
                type="button"
                className="h-11 rounded-full bg-[#f2f1ed] px-4 text-sm text-[#26251e]"
                onClick={() => {
                  if (!metro.playing && !session.running) session.start();
                  metro.toggle();
                }}
              >
                {metro.playing ? "停止" : "开始"}
              </button>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <span
                className={`h-3 w-3 rounded-full ${
                  metro.playing && metro.tick % 2 === 1
                    ? "bg-[#f54e00]"
                    : "bg-[#e6e5e0]"
                }`}
              />
              <button
                type="button"
                className="h-11 w-14 rounded-full bg-[#f2f1ed] text-sm text-[#26251e]"
                onClick={() => metro.setBpm(metro.bpm - 5)}
              >
                −5
              </button>
              <p className="min-w-16 text-center font-mono text-3xl text-[#26251e]">
                {metro.bpm}
              </p>
              <button
                type="button"
                className="h-11 w-14 rounded-full bg-[#f2f1ed] text-sm text-[#26251e]"
                onClick={() => metro.setBpm(metro.bpm + 5)}
              >
                +5
              </button>
            </div>
            {lastCleanBpm !== null && (
              <button
                type="button"
                className="mt-2 text-sm text-[#6f6d66]"
                onClick={() => metro.setBpm(lastCleanBpm)}
              >
                上次干净 {lastCleanBpm}
              </button>
            )}
            <label className="mt-3 block text-xs text-[#8a8880]">
              速度
              <input
                type="range"
                min={MIN_BPM}
                max={MAX_BPM}
                value={metro.bpm}
                className="practice-range mt-1 w-full"
                onChange={(event) => metro.setBpm(Number(event.target.value))}
              />
            </label>
            <label className="mt-2 block text-xs text-[#8a8880]">
              音量
              <input
                type="range"
                min={0}
                max={100}
                value={metro.volume}
                className="practice-range mt-1 w-full"
                onChange={(event) =>
                  metro.setVolume(Number(event.target.value))
                }
              />
            </label>
          </section>

          <section className="mt-8 border-t border-[#e6e5e0] pt-5">
            <h2 className="mb-3 text-sm text-[#8a8880]">C 大调 0–12 品</h2>
            <CMajorMap />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className={`h-11 flex-1 rounded-full text-sm ${
                  clean
                    ? "bg-[#26251e] text-[#f7f7f4]"
                    : "bg-[#f2f1ed] text-[#26251e]"
                }`}
                onClick={() => setClean(true)}
              >
                干净
              </button>
              <button
                type="button"
                className={`h-11 flex-1 rounded-full text-sm ${
                  !clean
                    ? "bg-[#26251e] text-[#f7f7f4]"
                    : "bg-[#f2f1ed] text-[#26251e]"
                }`}
                onClick={() => setClean(false)}
              >
                有杂音
              </button>
            </div>
            <button
              type="button"
              className="mt-3 h-11 w-full rounded-full border border-[#e6e5e0] text-sm text-[#26251e]"
              onClick={saveScale}
            >
              记下当前速度
            </button>
          </section>

          <section
            id="fretboard"
            className="mt-8 border-t border-[#e6e5e0] pt-5"
          >
            <h2 className="mb-3 text-sm text-[#8a8880]">指板</h2>
            <FretboardDetect />
          </section>

          <Link
            href="/tools"
            className="mt-6 flex h-12 items-center justify-center rounded-full bg-[#f2f1ed] text-sm text-[#26251e]"
          >
            调音
          </Link>
        </>
      )}
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common", "user"])),
  },
});
