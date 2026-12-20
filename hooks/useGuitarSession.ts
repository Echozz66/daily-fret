import { useCallback, useEffect, useRef, useState } from "react";
import { App } from "@capacitor/app";
import { localDateStr } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";
import { GUITAR_DAY_SECONDS, takeFlushableSeconds } from "@/utils/guitarDay";

type SessionResponse = {
  session: { seconds: number };
  complete: boolean;
};

export function useGuitarSession(enabled: boolean) {
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [wakeOk, setWakeOk] = useState(false);
  const pendingMsRef = useRef(0);
  const runningSinceRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  const flushingRef = useRef(false);
  const flushQueuedRef = useRef(false);
  const serverSecondsRef = useRef(0);

  const captureRunning = useCallback(() => {
    if (runningSinceRef.current === null) return;
    pendingMsRef.current += performance.now() - runningSinceRef.current;
    runningSinceRef.current = runningRef.current ? performance.now() : null;
  }, []);

  const displaySeconds = useCallback(() => {
    const live =
      runningSinceRef.current === null
        ? 0
        : performance.now() - runningSinceRef.current;
    return (
      serverSecondsRef.current +
      Math.floor((pendingMsRef.current + live) / 1000)
    );
  }, []);

  const flush = useCallback(async () => {
    if (flushingRef.current) {
      flushQueuedRef.current = true;
      return;
    }
    captureRunning();
    const chunk = takeFlushableSeconds(pendingMsRef.current);
    if (chunk.seconds < 1) {
      setSeconds(displaySeconds());
      return;
    }
    flushingRef.current = true;
    pendingMsRef.current = chunk.restMs;
    try {
      const result = await practicePost<SessionResponse>("session", {
        seconds: chunk.seconds,
        practicedOn: localDateStr(),
      });
      serverSecondsRef.current = result.session.seconds;
      setSeconds(displaySeconds());
    } catch {
      pendingMsRef.current += chunk.seconds * 1000;
      setSeconds(displaySeconds());
    } finally {
      flushingRef.current = false;
      if (flushQueuedRef.current) {
        flushQueuedRef.current = false;
        void flush();
      }
    }
  }, [captureRunning, displaySeconds]);

  const pauseInternal = useCallback(() => {
    captureRunning();
    runningSinceRef.current = null;
    runningRef.current = false;
    setRunning(false);
    void flush();
  }, [captureRunning, flush]);

  useEffect(() => {
    if (!enabled) return;
    practiceGet<SessionResponse>(`session?day=${localDateStr()}`)
      .then((data) => {
        serverSecondsRef.current = data.session.seconds;
        setSeconds(displaySeconds());
      })
      .catch(() => undefined);
  }, [displaySeconds, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const tick = window.setInterval(() => {
      if (!runningRef.current || document.hidden) return;
      setSeconds(displaySeconds());
    }, 250);
    const post = window.setInterval(() => {
      void flush();
    }, 10000);
    const onHide = () => {
      if (document.hidden) pauseInternal();
    };
    const onLeave = () => {
      pauseInternal();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onLeave);
    const cap = App.addListener("pause", () => {
      pauseInternal();
    });
    return () => {
      window.clearInterval(tick);
      window.clearInterval(post);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onLeave);
      void cap.then((handle) => handle.remove());
      pauseInternal();
    };
  }, [displaySeconds, enabled, flush, pauseInternal]);

  useEffect(() => {
    if (
      !running ||
      typeof navigator === "undefined" ||
      !("wakeLock" in navigator)
    ) {
      setWakeOk(false);
      return;
    }
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = () => {
      navigator.wakeLock
        .request("screen")
        .then((sentinel) => {
          if (cancelled) {
            sentinel.release().catch(() => undefined);
            return;
          }
          lock = sentinel;
          setWakeOk(true);
        })
        .catch(() => setWakeOk(false));
    };
    request();
    const onVisible = () => {
      if (!document.hidden && runningRef.current) request();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => undefined);
      setWakeOk(false);
    };
  }, [running]);

  return {
    seconds,
    running,
    wakeOk,
    complete: seconds >= GUITAR_DAY_SECONDS,
    start: () => {
      if (runningRef.current) return;
      runningRef.current = true;
      runningSinceRef.current = performance.now();
      setRunning(true);
    },
    pause: pauseInternal,
  };
}
