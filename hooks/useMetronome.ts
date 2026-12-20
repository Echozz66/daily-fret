import { useCallback, useEffect, useRef, useState } from "react";

export const MIN_BPM = 30;
export const MAX_BPM = 240;

const BPM_KEY = "metro-bpm";
const VOLUME_KEY = "metro-volume";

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
  const [volume, setVolumeState] = useState(30);

  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const nextTimeRef = useRef(0);
  const bpmRef = useRef(bpm);
  const volumeRef = useRef(volume);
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
  }, []);

  useEffect(() => stop, [stop]);

  const start = useCallback(() => {
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    nextTimeRef.current = ctx.currentTime + 0.05;

    const click = (time: number) => {
      const peak = (volumeRef.current / 100) * 0.4;
      const delay = Math.max(0, (time - ctx.currentTime) * 1000);
      window.setTimeout(() => setTick((value) => value + 1), delay);
      if (peak <= 0) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 1000;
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

  return { bpm, setBpm, playing, tick, volume, setVolume, start, stop, toggle };
}
