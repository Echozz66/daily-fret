import { useCallback, useEffect, useRef, useState } from "react";

export const MIN_BPM = 30;
export const MAX_BPM = 240;

export type TimeSignature = "2/4" | "3/4" | "4/4" | "6/8";
export const TIME_SIGNATURES: readonly TimeSignature[] = [
  "2/4",
  "3/4",
  "4/4",
  "6/8",
];

export function beatsPerMeasure(sig: TimeSignature): number {
  if (sig === "2/4") return 2;
  if (sig === "3/4") return 3;
  if (sig === "6/8") return 6;
  return 4;
}

const BPM_KEY = "metro-bpm";
const VOLUME_KEY = "metro-volume";
const SIG_KEY = "metro-signature";
const TAP_RESET_MS = 2000;
const TAP_WINDOW = 8;

function loadNumber(key: string): number | null {
  try {
    const stored = localStorage.getItem(key);
    if (stored === null) return null;
    const value = Number(stored);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function saveValue(key: string, value: string | number) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Private mode can refuse writes.
  }
}

function scheduleWoodblock(
  ctx: AudioContext,
  time: number,
  volumeRatio: number,
  accent: boolean
) {
  if (volumeRatio <= 0) return;
  const peak = volumeRatio * (accent ? 0.5 : 0.3);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(accent ? 1160 : 820, time);
  osc.frequency.exponentialRampToValueAtTime(accent ? 760 : 540, time + 0.03);

  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(peak, time + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

  osc.connect(gain).connect(ctx.destination);
  osc.start(time);
  osc.stop(time + 0.05);
}

export function useMetronome(initialBpm = 80) {
  const [bpm, setBpmState] = useState(initialBpm);
  const [playing, setPlaying] = useState(false);
  const [beatIndex, setBeatIndex] = useState(-1);
  const [volume, setVolumeState] = useState(70);
  const [timeSignature, setTimeSignatureState] = useState<TimeSignature>("4/4");

  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const uiTimersRef = useRef<Set<number>>(new Set());
  const nextTimeRef = useRef(0);
  const counterRef = useRef(0);
  const bpmRef = useRef(bpm);
  const volumeRef = useRef(volume);
  const sigRef = useRef<TimeSignature>(timeSignature);
  const tapsRef = useRef<number[]>([]);

  bpmRef.current = bpm;
  volumeRef.current = volume;
  sigRef.current = timeSignature;

  useEffect(() => {
    const storedBpm = loadNumber(BPM_KEY);
    const storedVolume = loadNumber(VOLUME_KEY);
    if (storedBpm !== null) {
      setBpmState(Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(storedBpm))));
    }
    if (storedVolume !== null) {
      setVolumeState(Math.min(100, Math.max(0, Math.round(storedVolume))));
    }
    try {
      const storedSig = localStorage.getItem(SIG_KEY) as TimeSignature | null;
      if (storedSig && TIME_SIGNATURES.includes(storedSig)) {
        setTimeSignatureState(storedSig);
      }
    } catch {
      // ignore
    }
  }, []);

  const clearUiTimers = useCallback(() => {
    uiTimersRef.current.forEach((id) => window.clearTimeout(id));
    uiTimersRef.current.clear();
  }, []);

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    clearUiTimers();
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => undefined);
      ctxRef.current = null;
    }
    counterRef.current = 0;
    setBeatIndex(-1);
    setPlaying(false);
  }, [clearUiTimers]);

  useEffect(() => stop, [stop]);

  const start = useCallback(() => {
    stop();
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    nextTimeRef.current = ctx.currentTime + 0.05;
    counterRef.current = 0;

    const click = (time: number, idx: number) => {
      const totalBeats = beatsPerMeasure(sigRef.current);
      const beat = idx % totalBeats;
      const delay = Math.max(0, (time - ctx.currentTime) * 1000);
      const timerId = window.setTimeout(() => {
        uiTimersRef.current.delete(timerId);
        setBeatIndex(beat);
      }, delay);
      uiTimersRef.current.add(timerId);

      scheduleWoodblock(ctx, time, volumeRef.current / 100, beat === 0);
    };

    timerRef.current = window.setInterval(() => {
      if (ctx.currentTime - nextTimeRef.current > 0.15) {
        nextTimeRef.current = ctx.currentTime + 0.05;
      }
      while (nextTimeRef.current < ctx.currentTime + 0.1) {
        click(nextTimeRef.current, counterRef.current);
        counterRef.current += 1;
        const interval =
          sigRef.current === "6/8"
            ? 60 / bpmRef.current / 2
            : 60 / bpmRef.current;
        nextTimeRef.current += interval;
      }
    }, 25);
    setPlaying(true);
  }, [stop]);

  const setBpm = useCallback((value: number) => {
    const clamped = Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(value)));
    setBpmState(clamped);
    saveValue(BPM_KEY, clamped);
  }, []);

  const setVolume = useCallback((value: number) => {
    const clamped = Math.min(100, Math.max(0, Math.round(value)));
    setVolumeState(clamped);
    saveValue(VOLUME_KEY, clamped);
  }, []);

  const setTimeSignature = useCallback((next: TimeSignature) => {
    setTimeSignatureState(next);
    counterRef.current = 0;
    setBeatIndex((prev) => (prev >= 0 ? 0 : -1));
    saveValue(SIG_KEY, next);
  }, []);

  const toggle = useCallback(() => {
    if (playing) stop();
    else start();
  }, [playing, start, stop]);

  const tap = useCallback(() => {
    const now = performance.now();
    const taps = tapsRef.current;
    const last = taps[taps.length - 1];
    if (last !== undefined && now - last > TAP_RESET_MS) {
      taps.length = 0;
    }
    taps.push(now);
    if (taps.length > TAP_WINDOW) taps.shift();
    if (taps.length < 2) return;
    let sum = 0;
    for (let i = 1; i < taps.length; i++) sum += taps[i] - taps[i - 1];
    const avg = sum / (taps.length - 1);
    if (avg <= 0) return;
    setBpm(60000 / avg);
  }, [setBpm]);

  const beatCount = beatsPerMeasure(timeSignature);

  return {
    bpm,
    setBpm,
    playing,
    beatIndex,
    tick: beatIndex >= 0 ? beatIndex : 0,
    beatCount,
    timeSignature,
    setTimeSignature,
    volume,
    setVolume,
    start,
    stop,
    toggle,
    tap,
  };
}
