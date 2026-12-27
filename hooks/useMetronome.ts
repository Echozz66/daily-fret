import { useCallback, useEffect, useRef, useState } from "react";

export const MIN_BPM = 30;
export const MAX_BPM = 240;
export type BeatsPerBar = 2 | 3 | 4 | 6;

const KEYS = {
  bpm: "metro-bpm",
  beats: "metro-beats",
};

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode can refuse writes.
  }
}

function loadNumber(key: string, fallback: number, min: number, max: number) {
  const stored = load(key);
  if (stored === null) return fallback;
  const value = Number(stored);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function useMetronome(initialBpm = 80) {
  const [bpm, setBpmState] = useState(initialBpm);
  const [playing, setPlaying] = useState(false);
  const [tick, setTick] = useState(-1);
  const [beats, setBeatsState] = useState<BeatsPerBar>(4);

  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const nextTimeRef = useRef(0);
  const beatRef = useRef(0);
  const settingsRef = useRef({ bpm, beats });
  settingsRef.current = { bpm, beats };

  useEffect(() => {
    setBpmState(loadNumber(KEYS.bpm, initialBpm, MIN_BPM, MAX_BPM));
    const storedBeats = loadNumber(KEYS.beats, 4, 2, 6);
    setBeatsState(
      storedBeats === 6 ? 6 : ((Math.min(4, storedBeats) as 2 | 3 | 4))
    );
  }, [initialBpm]);

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => undefined);
      ctxRef.current = null;
    }
    beatRef.current = 0;
    setTick(-1);
    setPlaying(false);
  }, []);

  useEffect(() => stop, [stop]);

  const start = useCallback(() => {
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    nextTimeRef.current = ctx.currentTime + 0.05;
    beatRef.current = 0;

    const click = (time: number, peak: number, downbeat: boolean) => {
      const delay = Math.max(0, (time - ctx.currentTime) * 1000);
      const beatIndex = beatRef.current;
      window.setTimeout(() => setTick(beatIndex), delay);
      if (peak <= 0) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = downbeat ? 1320 : 1000;
      gain.gain.setValueAtTime(peak, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.03);
      osc.connect(gain).connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.04);
    };

    timerRef.current = window.setInterval(() => {
      const current = settingsRef.current;
      const peak = 0.12;
      while (nextTimeRef.current < ctx.currentTime + 0.1) {
        click(nextTimeRef.current, peak, beatRef.current === 0);
        nextTimeRef.current += 60 / current.bpm;
        beatRef.current = (beatRef.current + 1) % current.beats;
      }
    }, 25);
    setPlaying(true);
  }, []);

  const setBpm = useCallback((value: number) => {
    const clamped = Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(value)));
    setBpmState(clamped);
    save(KEYS.bpm, String(clamped));
  }, []);

  const setBeats = useCallback((value: BeatsPerBar) => {
    setBeatsState(value);
    save(KEYS.beats, String(value));
    beatRef.current = 0;
    setTick(-1);
  }, []);

  const toggle = useCallback(() => {
    if (playing) stop();
    else start();
  }, [playing, start, stop]);

  return {
    bpm,
    setBpm,
    playing,
    tick,
    beats,
    setBeats,
    start,
    stop,
    toggle,
  };
}
