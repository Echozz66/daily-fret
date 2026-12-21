import Head from "next/head";
import Link from "next/link";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { message } from "antd";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { LoginOrRegist } from "@/components/LoginOrRegist";
import { CMajorMap } from "@/components/PracticeSession/CMajorMap";
import { useSharedGuitarSession } from "@/hooks/GuitarSessionContext";
import { FretboardDetect } from "@/components/PracticeSession/FretboardDetect";
import { TunerPanel } from "@/components/PracticeTools/TunerPanel";
import { formatClock, formatRemain } from "@/utils/practiceSummary";
import { todayShanghai } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";
import { apiState } from "@/services/state";

type Pane = "scale" | "fret" | "tune";

function paneFromHash(hash: string): Pane {
  if (hash === "#fretboard") return "fret";
  if (hash === "#tune") return "tune";
  return "scale";
}

export default function SessionPage() {
  const router = useRouter();
  const { user } = useSnapshot(appStore);
  const loggedIn = Boolean(user?.name);
  const session = useSharedGuitarSession();
  const metro = session.metro;
  const [lastCleanBpm, setLastCleanBpm] = useState<number | null>(null);
  const [pane, setPane] = useState<Pane>("scale");
  const appliedCleanRef = useRef(false);
  const setBpmRef = useRef(metro.setBpm);
  setBpmRef.current = metro.setBpm;

  useEffect(() => {
    setPane(paneFromHash(window.location.hash));
    window.scrollTo(0, 0);
    const onHash = () => {
      setPane(paneFromHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [router.asPath]);

  useEffect(() => {
    if (!loggedIn) return;
    let tries = 0;
    const load = () => {
      if (!apiState.authToken) return Promise.reject(new Error("WAIT_AUTH"));
      return practiceGet<{
        lastCleanScale: { bpm: number } | null;
      }>(`detect?day=${todayShanghai()}`).then((data) => {
        const bpm = data.lastCleanScale?.bpm ?? null;
        setLastCleanBpm(bpm);
        if (bpm !== null && !appliedCleanRef.current) {
          appliedCleanRef.current = true;
          setBpmRef.current(bpm);
        }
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

  async function saveScale(clean: boolean) {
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

  function openPane(next: Pane) {
    setPane(next);
    const hash =
      next === "fret" ? "#fretboard" : next === "tune" ? "#tune" : "";
    const url = hash ? `/session${hash}` : "/session";
    router
      .replace(url, undefined, { shallow: true, scroll: false })
      .catch(() => undefined);
  }

  return (
    <div className="mx-auto max-w-lg overflow-x-hidden px-4 pb-6 pt-4 md:max-w-3xl md:px-6">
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
          {session.running || session.seconds === 0 ? (
            <p className="text-sm text-[#8a8880]">
              {session.complete
                ? "可以停了"
                : session.running
                  ? "练琴中"
                  : "满 10 分钟算今天练过"}
            </p>
          ) : (
            <>
              <p className="text-sm text-[#8a8880]">
                {session.complete
                  ? "可以停了"
                  : `还差 ${formatRemain(session.seconds)}`}
              </p>
              <p className="page-title mt-1 font-mono text-5xl tracking-tight text-[#26251e]">
                {formatClock(session.seconds)}
              </p>
              <p className="mt-1 text-xs text-[#8a8880]">已暂停</p>
            </>
          )}
          {session.running && (
            <p className="mt-1 text-xs text-[#8a8880]">
              {session.wakeOk ? "屏幕保持常亮" : "屏幕可能会灭"}
            </p>
          )}
          <button
            type="button"
            className="mt-3 h-12 w-full rounded-full bg-[#26251e] text-base text-[#f7f7f4]"
            onClick={() =>
              session.running ? session.pause() : session.start()
            }
          >
            {session.running ? "暂停" : session.seconds > 0 ? "继续" : "开始"}
          </button>

          <section className="mt-4 border-t border-[#e6e5e0] pt-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {[0, 1, 2, 3].map((index) => (
                  <span
                    key={index}
                    className={`h-3 w-3 rounded-full ${
                      metro.playing && metro.beat === index
                        ? "bg-[#f54e00]"
                        : "bg-[#e6e5e0]"
                    }`}
                  />
                ))}
                <p className="ml-1 font-mono text-2xl text-[#26251e]">
                  {metro.bpm}
                </p>
              </div>
              <button
                type="button"
                className="h-11 rounded-full bg-[#f2f1ed] px-4 text-sm text-[#26251e]"
                onClick={() => {
                  if (!metro.playing && !session.running) session.start();
                  metro.toggle();
                }}
              >
                {metro.playing ? "停止" : "节拍"}
              </button>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                className="h-11 w-14 rounded-full bg-[#f2f1ed] text-sm text-[#26251e]"
                onClick={() => metro.setBpm(metro.bpm - 5)}
              >
                −5
              </button>
              <button
                type="button"
                className="h-11 w-14 rounded-full bg-[#f2f1ed] text-sm text-[#26251e]"
                onClick={() => metro.setBpm(metro.bpm + 5)}
              >
                +5
              </button>
              <button
                type="button"
                className="h-11 rounded-full bg-[#f2f1ed] px-4 text-sm text-[#26251e]"
                onClick={metro.tap}
              >
                Tap
              </button>
              {lastCleanBpm !== null && (
                <button
                  type="button"
                  className="h-11 rounded-full px-2 text-sm text-[#6f6d66]"
                  onClick={() => metro.setBpm(lastCleanBpm)}
                >
                  上次干净 {lastCleanBpm}
                </button>
              )}
            </div>
          </section>

          <div className="mt-4 flex gap-2">
            {(
              [
                ["scale", "音阶"],
                ["fret", "指板"],
                ["tune", "调音"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`h-11 flex-1 rounded-full text-sm ${
                  pane === key
                    ? "bg-[#26251e] text-[#f7f7f4]"
                    : "bg-[#f2f1ed] text-[#26251e]"
                }`}
                onClick={() => openPane(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {pane === "scale" && (
            <section className="mt-4">
              <CMajorMap compact />
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="h-11 flex-1 rounded-full bg-[#26251e] text-sm text-[#f7f7f4]"
                  onClick={() => saveScale(true)}
                >
                  干净
                </button>
                <button
                  type="button"
                  className="h-11 flex-1 rounded-full bg-[#f2f1ed] text-sm text-[#26251e]"
                  onClick={() => saveScale(false)}
                >
                  有杂音
                </button>
              </div>
            </section>
          )}

          {pane === "fret" && (
            <section id="fretboard" className="mt-4">
              <FretboardDetect />
            </section>
          )}

          {pane === "tune" && (
            <section className="mt-4">
              <TunerPanel />
            </section>
          )}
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
