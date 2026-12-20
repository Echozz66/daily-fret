import { useCallback, useEffect, useRef, useState } from "react";
import { localDateStr } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";
import { GUITAR_DAY_SECONDS } from "@/utils/guitarDay";

type SessionResponse = {
  session: { seconds: number };
  complete: boolean;
};

export function useGuitarSession(enabled: boolean) {
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const pendingRef = useRef(0);
  const runningRef = useRef(false);
  runningRef.current = running;

  const flush = useCallback(async () => {
    const delta = pendingRef.current;
    if (delta < 1) return;
    pendingRef.current = 0;
    try {
      const result = await practicePost<SessionResponse>("session", {
        seconds: delta,
        practicedOn: localDateStr(),
      });
      setSeconds(result.session.seconds + pendingRef.current);
    } catch {
      pendingRef.current += delta;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    practiceGet<SessionResponse>(`session?day=${localDateStr()}`)
      .then((data) => setSeconds(data.session.seconds))
      .catch(() => undefined);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const tick = window.setInterval(() => {
      if (!runningRef.current || document.hidden) return;
      pendingRef.current += 1;
      setSeconds((value) => value + 1);
    }, 1000);
    const post = window.setInterval(() => {
      void flush();
    }, 10000);
    const onHide = () => {
      if (document.hidden) {
        setRunning(false);
        void flush();
      }
    };
    const onLeave = () => {
      void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onLeave);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(post);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onLeave);
      void flush();
    };
  }, [enabled, flush]);

  useEffect(() => {
    if (
      !running ||
      typeof navigator === "undefined" ||
      !("wakeLock" in navigator)
    ) {
      return;
    }
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock
      .request("screen")
      .then((sentinel) => {
        lock = sentinel;
      })
      .catch(() => undefined);
    return () => {
      lock?.release().catch(() => undefined);
    };
  }, [running]);

  return {
    seconds,
    running,
    complete: seconds >= GUITAR_DAY_SECONDS,
    start: () => setRunning(true),
    pause: () => {
      setRunning(false);
      void flush();
    },
  };
}
