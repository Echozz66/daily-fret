import { useCallback, useEffect, useRef, useState } from "react";

export const MIN_BPM = 30;
export const MAX_BPM = 240;

const BPM_KEY = "metro-bpm";
const VOLUME_KEY = "metro-volume";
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

function saveNumber(key: string, value: number) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Private mode can refuse writes.
  }
}

export function useMetronome(initialBpm = 80) {
  const [bpm, setBpmState] = useState(initialBpm);
  const [playing, setPlaying] = useState(false);
  const [tick, setTick] = useState(0);
  const [beat, setBeat] = useState(0);
  const [volume, setVolumeState] = useState(30);
  const beatRef = useRef(0);

  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const nextTimeRef = useRef(0);
  const bpmRef = useRef(bpm);
  const volumeRef = useRef(volume);
  const tapsRef = useRef<number[]>([]);
  bpmRef.current = bpm;
  volumeRef.current = volume;

  useEffect(() => {
    const storedBpm = loadNumber(BPM_KEY);
    const storedVolume = loadNumber(VOLUME_KEY);
    if (storedBpm !== null) {
      setBpmState(Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(storedBpm))));
    }
    if (storedVolume !== null) {
      setVolumeState(Math.min(100, Math.max(0, Math.round(storedVolume))));
    }
  }, []);

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => undefined);
      ctxRef.current = null;
    }
    setPlaying(false);
    beatRef.current = 0;
    setBeat(0);
  }, []);

  useEffect(() => stop, [stop]);

  const start = useCallback(() => {
    const audioSession = (
      navigator as Navigator & { audioSession?: { type: string } }
    ).audioSession;
    if (audioSession) audioSession.type = "playback";
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    nextTimeRef.current = ctx.currentTime + 0.05;

    const click = (time: number) => {
      const downbeat = beatRef.current % 4 === 0;
      const peak = (volumeRef.current / 100) * (downbeat ? 0.55 : 0.32);
      const delay = Math.max(0, (time - ctx.currentTime) * 1000);
      const nextBeat = beatRef.current % 4;
      beatRef.current += 1;
      window.setTimeout(() => {
        setTick((value) => value + 1);
        setBeat(nextBeat);
      }, delay);
      if (peak <= 0) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = downbeat ? 1400 : 900;
      gain.gain.setValueAtTime(peak, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.03);
      osc.connect(gain).connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.04);
    };

    timerRef.current = window.setInterval(() => {
      while (nextTimeRef.current < ctx.currentTime + 0.1) {
        click(nextTimeRef.current);
        nextTimeRef.current += 60 / bpmRef.current;
      }
    }, 25);
    setPlaying(true);
  }, []);

  const setBpm = useCallback((value: number) => {
    const clamped = Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(value)));
    setBpmState(clamped);
    saveNumber(BPM_KEY, clamped);
  }, []);

  const setVolume = useCallback((value: number) => {
    const clamped = Math.min(100, Math.max(0, Math.round(value)));
    setVolumeState(clamped);
    saveNumber(VOLUME_KEY, clamped);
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

  return {
    bpm,
    setBpm,
    playing,
    tick,
    beat,
    volume,
    setVolume,
    start,
    stop,
    toggle,
    tap,
  };
}
