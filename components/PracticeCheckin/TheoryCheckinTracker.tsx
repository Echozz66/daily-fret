import { useRouter } from "next/router";
import { useEffect, useRef } from "react";
import { useSnapshot } from "valtio";
import { apiState } from "@/services/state";
import { appStore } from "@/stores/store";
import { localDateStr } from "@/utils/practiceDate";
import { practicePost } from "@/utils/practiceApi";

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

  useEffect(() => {
    activityRef.current = activityForRoute(router.pathname, router.asPath);
    pendingRef.current = 0;
  }, [router.pathname, router.asPath, user?.name]);

  useEffect(() => {
    const post = window.setInterval(() => {
      const activity = activityRef.current;
      if (!activity || document.hidden || !apiState.authToken) return;
      pendingRef.current += 15;
      const seconds = pendingRef.current;
      pendingRef.current = 0;
      practicePost("activity", {
        activity,
        seconds,
        practicedOn: localDateStr(),
      }).catch(() => {
        pendingRef.current += seconds;
      });
    }, 15000);
    return () => window.clearInterval(post);
  }, []);

  return null;
}
