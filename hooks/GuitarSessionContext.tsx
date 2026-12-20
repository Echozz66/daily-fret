import { createContext, useContext, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { useGuitarSession } from "@/hooks/useGuitarSession";
import { formatClock } from "@/utils/practiceSummary";

const KEEP_ROUTES = new Set([
  "/session",
  "/guitar-practice",
  "/tuner",
  "/tools",
  "/metronome",
]);

type GuitarSession = ReturnType<typeof useGuitarSession>;

const GuitarSessionContext = createContext<GuitarSession | null>(null);

function PracticeClockBar() {
  const router = useRouter();
  const { user } = useSnapshot(appStore);
  const session = useSharedGuitarSession();
  if (!user?.name) return null;
  if (router.pathname === "/session") return null;
  if (!KEEP_ROUTES.has(router.pathname)) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#e6e5e0] bg-[#f7f7f4] px-4 py-2">
      <Link href="/session" className="font-mono text-sm text-[#26251e]">
        练琴 {formatClock(session.seconds)}
      </Link>
      <button
        type="button"
        className="h-9 rounded-full bg-[#f2f1ed] px-4 text-sm text-[#26251e]"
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

  const running = session.running;
  const pause = session.pause;
  useEffect(() => {
    if (!KEEP_ROUTES.has(router.pathname) && running) pause();
  }, [pause, router.pathname, running]);

  return (
    <GuitarSessionContext.Provider value={session}>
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
