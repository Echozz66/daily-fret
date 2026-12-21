import { useCallback, useEffect, useRef, useState } from "react";
import { App } from "@capacitor/app";
import { todayShanghai } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";
import { isGuitarDayComplete, takeFlushableSeconds } from "@/utils/guitarDay";
import { apiState } from "@/services/state";

type SessionResponse = {
  session: { seconds: number };
  complete: boolean;
  accepted?: number;
};

function newBeatId() {
  return crypto.randomUUID();
}

export function useGuitarSession(enabled: boolean) {
  const [seconds, setSeconds] = useState(0);
  const [serverComplete, setServerComplete] = useState(false);
  const [running, setRunning] = useState(false);
  const [wakeOk, setWakeOk] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const pendingMsRef = useRef(0);
  const runningSinceRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  const flushingRef = useRef(false);
  const flushQueuedRef = useRef<{
    keepalive: boolean;
    practicedOn: string;
  } | null>(null);
  const serverSecondsRef = useRef(0);
  const beatRef = useRef<{ id: string; seconds: number } | null>(null);
  const dayRef = useRef(todayShanghai());
  const epochRef = useRef(0);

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

  const flush = useCallback(
    async (keepalive = false, practicedOn = dayRef.current) => {
      if (document.hidden && runningRef.current) {
        captureRunning();
        runningSinceRef.current = null;
        runningRef.current = false;
        setRunning(false);
      }
      if (flushingRef.current) {
        flushQueuedRef.current = { keepalive, practicedOn };
        return;
      }
      captureRunning();
      const chunk = takeFlushableSeconds(pendingMsRef.current);
      if (chunk.seconds < 1) {
        setSeconds(displaySeconds());
        return serverSecondsRef.current;
      }
      const beat = beatRef.current ?? {
        id: newBeatId(),
        seconds: chunk.seconds,
      };
      beat.seconds = chunk.seconds;
      beatRef.current = beat;
      flushingRef.current = true;
      pendingMsRef.current = chunk.restMs;
      const epoch = epochRef.current;
      try {
        const result = await practicePost<SessionResponse>(
          "session",
          {
            seconds: beat.seconds,
            beatId: beat.id,
            practicedOn,
          },
          { keepalive }
        );
        if (epoch !== epochRef.current) return;
        const accepted = result.accepted ?? beat.seconds;
        if (accepted < beat.seconds) {
          pendingMsRef.current += (beat.seconds - accepted) * 1000;
        }
        if (accepted > 0) beatRef.current = null;
        serverSecondsRef.current = Math.max(
          serverSecondsRef.current,
          result.session.seconds
        );
        if (result.complete) setServerComplete(true);
        setSeconds(displaySeconds());
        return result.session.seconds;
      } catch {
        if (epoch !== epochRef.current) return;
        pendingMsRef.current += beat.seconds * 1000;
        setSeconds(displaySeconds());
        return serverSecondsRef.current;
      } finally {
        flushingRef.current = false;
        const queued = flushQueuedRef.current;
        flushQueuedRef.current = null;
        if (queued && epoch === epochRef.current) {
          void flush(queued.keepalive, queued.practicedOn);
        }
      }
    },
    [captureRunning, displaySeconds]
  );

  const pauseInternal = useCallback(() => {
    captureRunning();
    runningSinceRef.current = null;
    runningRef.current = false;
    setRunning(false);
    void flush(true);
  }, [captureRunning, flush]);

  const resetLocal = useCallback(() => {
    epochRef.current += 1;
    pendingMsRef.current = 0;
    runningSinceRef.current = null;
    runningRef.current = false;
    flushingRef.current = false;
    flushQueuedRef.current = null;
    serverSecondsRef.current = 0;
    beatRef.current = null;
    setSeconds(0);
    setServerComplete(false);
    setRunning(false);
    setLoaded(false);
  }, []);

  useEffect(() => {
    if (enabled) return;
    void flush(true).finally(() => resetLocal());
  }, [enabled, flush, resetLocal]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let tries = 0;
    const load = () => {
      if (!apiState.authToken) return Promise.reject(new Error("WAIT_AUTH"));
      return practiceGet<SessionResponse>(`session?day=${todayShanghai()}`);
    };
    const timer = window.setInterval(() => {
      tries += 1;
      load()
        .then((data) => {
          if (cancelled) return;
          window.clearInterval(timer);
          serverSecondsRef.current = Math.max(
            serverSecondsRef.current,
            data.session.seconds
          );
          if (data.complete) setServerComplete(true);
          setSeconds(displaySeconds());
          setLoaded(true);
        })
        .catch(() => {
          if (tries >= 8) {
            window.clearInterval(timer);
            setLoaded(true);
          }
        });
    }, 400);
    load()
      .then((data) => {
        if (cancelled) return;
        window.clearInterval(timer);
        serverSecondsRef.current = Math.max(
          serverSecondsRef.current,
          data.session.seconds
        );
        if (data.complete) setServerComplete(true);
        setSeconds(displaySeconds());
        setLoaded(true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [displaySeconds, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const tick = window.setInterval(() => {
      if (document.hidden) {
        if (runningRef.current) pauseInternal();
        return;
      }
      const today = todayShanghai();
      if (today !== dayRef.current) {
        const previousDay = dayRef.current;
        dayRef.current = today;
        if (runningRef.current) {
          captureRunning();
          runningSinceRef.current = null;
          runningRef.current = false;
          setRunning(false);
        }
        void flush(true, previousDay).finally(() => {
          resetLocal();
          practiceGet<SessionResponse>(`session?day=${today}`)
            .then((data) => {
              serverSecondsRef.current = data.session.seconds;
              if (data.complete) setServerComplete(true);
              setSeconds(displaySeconds());
              setLoaded(true);
            })
            .catch(() => setLoaded(true));
        });
        return;
      }
      if (!runningRef.current) return;
      setSeconds(displaySeconds());
    }, 250);
    const post = window.setInterval(() => {
      if (document.hidden) return;
      void flush(false);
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
    };
  }, [
    captureRunning,
    displaySeconds,
    enabled,
    flush,
    pauseInternal,
    resetLocal,
  ]);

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

  const start = useCallback(() => {
    if (runningRef.current || document.hidden) return;
    runningRef.current = true;
    runningSinceRef.current = performance.now();
    setRunning(true);
  }, []);

  return {
    seconds,
    running,
    wakeOk,
    loaded,
    complete: serverComplete || isGuitarDayComplete(seconds),
    start,
    pause: pauseInternal,
    flush,
  };
}
