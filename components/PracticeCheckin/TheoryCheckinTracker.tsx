import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import { useSnapshot } from "valtio";
import { apiState } from "@/services/state";
import { appStore } from "@/stores/store";
import { localDateStr } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";

const CHECKIN_SECONDS = 45;

function activityForRoute(pathname: string, asPath: string): string | null {
  if (pathname.startsWith("/chord")) return "chord";
  if (pathname.startsWith("/guitar-practice")) return "fretboard";
  if (pathname.startsWith("/practice")) {
    return asPath.includes("rhythm") ? "rhythm" : "ear";
  }
  if (pathname.startsWith("/plan")) return "ear";
  return null;
}

export function TheoryCheckinTracker() {
  const router = useRouter();
  const { user } = useSnapshot(appStore);
  const pendingRef = useRef(0);
  const activityRef = useRef<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [done, setDone] = useState(false);
  const active = Boolean(activityForRoute(router.pathname, router.asPath));

  useEffect(() => {
    activityRef.current = activityForRoute(router.pathname, router.asPath);
    pendingRef.current = 0;
    setElapsed(0);
    setDone(false);
    if (!activityRef.current || !user?.name) return;
    practiceGet<{ checkin: unknown }>(`today?day=${localDateStr()}`)
      .then((data) => {
        if (data.checkin) setDone(true);
      })
      .catch(() => undefined);
  }, [router.pathname, router.asPath, user?.name]);

  useEffect(() => {
    const tick = window.setInterval(() => {
      if (!activityRef.current || document.hidden || !apiState.authToken)
        return;
      setElapsed((value) => Math.min(CHECKIN_SECONDS, value + 1));
    }, 1000);
    const post = window.setInterval(() => {
      const activity = activityRef.current;
      if (!activity || document.hidden || !apiState.authToken) return;
      pendingRef.current += 15;
      const seconds = pendingRef.current;
      pendingRef.current = 0;
      practicePost<{ checkedIn: boolean }>("activity", {
        activity,
        seconds,
        practicedOn: localDateStr(),
      })
        .then((result) => {
          if (result.checkedIn) setDone(true);
        })
        .catch(() => {
          pendingRef.current += seconds;
        });
    }, 15000);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(post);
    };
  }, []);

  if (!active || !user?.name) return null;

  const progress = done ? 1 : elapsed / CHECKIN_SECONDS;
  const radius = 10;
  const circ = 2 * Math.PI * radius;

  return (
    <div
      className="pointer-events-none fixed left-3 z-20"
      style={{ bottom: "calc(5.75rem + var(--safe-area-inset-bottom, 0px))" }}
      aria-hidden
    >
      <svg width="28" height="28" viewBox="0 0 28 28">
        <circle
          cx="14"
          cy="14"
          r={radius}
          fill="#f2f1ed"
          stroke="#e6e5e0"
          strokeWidth="2.5"
        />
        <circle
          cx="14"
          cy="14"
          r={radius}
          fill="none"
          stroke="#f54e00"
          strokeWidth="2.5"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - progress)}
          strokeLinecap="round"
          transform="rotate(-90 14 14)"
        />
        {done && (
          <path
            d="M9.5 14.2 12.4 17.2 18.6 10.8"
            fill="none"
            stroke="#f54e00"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}
      </svg>
    </div>
  );
}
