import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import { useSnapshot } from "valtio";
import { apiState } from "@/services/state";
import { appStore } from "@/stores/store";
import { localDateStr } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";

const CHECKIN_SECONDS = 45;

function activityForRoute(pathname: string, asPath: string): string | null {
  if (pathname.startsWith("/post/basic")) return "tutorial";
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
  const radius = 16;
  const circ = 2 * Math.PI * radius;

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-20 z-30 md:right-6 md:bottom-6"
      aria-hidden
    >
      <div className="md:bottom-auto">
        <svg width="44" height="44" viewBox="0 0 44 44">
          <circle
            cx="22"
            cy="22"
            r={radius}
            fill="#f2f1ed"
            stroke="#e6e5e0"
            strokeWidth="3"
          />
          <circle
            cx="22"
            cy="22"
            r={radius}
            fill="none"
            stroke="#f54e00"
            strokeWidth="3"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - progress)}
            strokeLinecap="round"
            transform="rotate(-90 22 22)"
          />
          {done && (
            <path
              d="M15 22.5 19.5 27 29 17"
              fill="none"
              stroke="#f54e00"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          )}
        </svg>
      </div>
    </div>
  );
}
