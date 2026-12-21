import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { useGuitarSession } from "@/hooks/useGuitarSession";
import { useMetronome } from "@/hooks/useMetronome";
import { formatClock } from "@/utils/practiceSummary";
import { playDoneCue } from "@/utils/practiceCue";

const KEEP_ROUTES = new Set([
  "/session",
  "/guitar-practice",
  "/tuner",
  "/tools",
  "/metronome",
]);

type GuitarSession = ReturnType<typeof useGuitarSession>;
type PracticeMetronome = ReturnType<typeof useMetronome>;

type SharedPractice = GuitarSession & {
  metro: PracticeMetronome;
};

const GuitarSessionContext = createContext<SharedPractice | null>(null);

function PracticeClockBar() {
  const router = useRouter();
  const { user } = useSnapshot(appStore);
  const session = useSharedGuitarSession();
  if (!user?.name) return null;
  if (router.pathname === "/session") return null;
  if (!KEEP_ROUTES.has(router.pathname)) return null;
  return (
    <div className="sticky top-[var(--app-header-offset)] z-20 flex items-center justify-between gap-3 border-b border-[#e6e5e0] bg-[#f7f7f4] px-4 py-2">
      <Link
        href="/session"
        className="inline-flex min-h-11 items-center font-mono text-base text-[#26251e]"
      >
        {session.running
          ? "练琴中"
          : session.seconds > 0
            ? `已练 ${formatClock(session.seconds)}`
            : "练琴"}
      </Link>
      <button
        type="button"
        className="h-11 min-w-20 rounded-full bg-[#f2f1ed] px-5 text-sm text-[#26251e]"
        onClick={() => (session.running ? session.pause() : session.start())}
      >
        {session.running ? "暂停" : session.seconds > 0 ? "继续" : "开始"}
      </button>
    </div>
  );
}

export function GuitarSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user } = useSnapshot(appStore);
  const session = useGuitarSession(Boolean(user?.name));
  const metro = useMetronome(80);
  const enteredSessionRef = useRef(false);
  const wasRunningRef = useRef(false);
  const prevSecondsRef = useRef(0);
  const cueArmedRef = useRef(false);

  const running = session.running;
  const pause = session.pause;
  const start = session.start;
  const metroPlaying = metro.playing;
  const stopMetro = metro.stop;

  useEffect(() => {
    if (!KEEP_ROUTES.has(router.pathname) && running) pause();
  }, [pause, router.pathname, running]);

  useLayoutEffect(() => {
    if (router.pathname !== "/session") {
      enteredSessionRef.current = false;
      return;
    }
    if (!user?.name) return;
    if (enteredSessionRef.current) return;
    enteredSessionRef.current = true;
    start();
  }, [router.pathname, start, user?.name]);

  useEffect(() => {
    if (wasRunningRef.current && !running && metroPlaying) stopMetro();
    wasRunningRef.current = running;
  }, [metroPlaying, running, stopMetro]);

  useEffect(() => {
    const onHide = () => {
      if (document.hidden && metroPlaying) stopMetro();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [metroPlaying, stopMetro]);

  useEffect(() => {
    if (!session.loaded) {
      cueArmedRef.current = false;
      prevSecondsRef.current = session.seconds;
      return;
    }
    if (!cueArmedRef.current) {
      cueArmedRef.current = true;
      prevSecondsRef.current = session.seconds;
      return;
    }
    if (prevSecondsRef.current < 600 && session.seconds >= 600) {
      playDoneCue();
    }
    prevSecondsRef.current = session.seconds;
  }, [session.loaded, session.seconds]);

  return (
    <GuitarSessionContext.Provider value={{ ...session, metro }}>
      {children}
    </GuitarSessionContext.Provider>
  );
}

export function useSharedGuitarSession() {
  const session = useContext(GuitarSessionContext);
  if (!session) {
    throw new Error("GuitarSessionProvider is missing");
  }
  return session;
}

export { PracticeClockBar };
