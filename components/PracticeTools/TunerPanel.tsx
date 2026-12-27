import { Button } from "antd";
import { useCallback, useEffect, useRef, useState } from "react";
import { playGuitarNote } from "@/utils/guitarTone";
import { detectPitch } from "@/utils/pitchDetect";

type Status = "starting" | "listening" | "denied" | "unsupported";
type Reading = {
  note: string;
  name: string;
  cents: number;
  stringLabel: string | null;
};

const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];
const STRINGS = new Map<number, string>([
  [64, "1 弦"],
  [59, "2 弦"],
  [55, "3 弦"],
  [50, "4 弦"],
  [45, "5 弦"],
  [40, "6 弦"],
]);
const OPEN_STRINGS = [
  ["6", "E2", 40],
  ["5", "A2", 45],
  ["4", "D3", 50],
  ["3", "G3", 55],
  ["2", "B3", 59],
  ["1", "E4", 64],
] as const;

function freqToReading(freq: number): Reading {
  const midi = 69 + 12 * Math.log2(freq / 440);
  const rounded = Math.round(midi);
  const cents = Math.max(-50, Math.min(50, Math.round((midi - rounded) * 100)));
  const name = NOTE_NAMES[((rounded % 12) + 12) % 12];
  const octave = Math.floor(rounded / 12) - 1;
  return {
    note: `${name}${octave}`,
    name,
    cents,
    stringLabel: STRINGS.get(rounded) ?? null,
  };
}

const CLARITY_GATE = 0.6;
const HISTORY_SIZE = 5;
const READING_HOLD_MS = 300;
// 调音器 10Hz 刷新足够，把主线程让给指针渲染
const DETECT_INTERVAL_MS = 100;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

export function TunerPanel({ hideTitle = false }: { hideTitle?: boolean }) {
  const [status, setStatus] = useState<Status>("starting");
  const [reading, setReading] = useState<Reading | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef(0);
  const cancelledRef = useRef(false);
  const historyRef = useRef<number[]>([]);
  const lastValidAtRef = useRef(0);
  const lastDetectAtRef = useRef(0);

  const stop = useCallback(() => {
    cancelledRef.current = true;
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    ctxRef.current?.close().catch(() => undefined);
    ctxRef.current = null;
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("unsupported");
      return;
    }
    setStatus("starting");
    cancelledRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      if (cancelledRef.current) {
        // 等权限期间组件已卸载，立即放掉到手的麦克风
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      // 参考音按钮可能已建过 AudioContext，先关掉旧的避免累积
      ctxRef.current?.close().catch(() => undefined);
      streamRef.current = stream;
      historyRef.current = [];
      lastValidAtRef.current = 0;
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      source.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      const loop = () => {
        const now = performance.now();
        if (now - lastDetectAtRef.current >= DETECT_INTERVAL_MS) {
          lastDetectAtRef.current = now;
          analyser.getFloatTimeDomainData(buf);
          const pitch = detectPitch(buf, ctx.sampleRate);
          if (pitch && pitch.clarity >= CLARITY_GATE) {
            const history = historyRef.current;
            history.push(pitch.freq);
            if (history.length > HISTORY_SIZE) history.shift();
            lastValidAtRef.current = now;
            setReading(freqToReading(median(history)));
          } else if (now - lastValidAtRef.current > READING_HOLD_MS) {
            historyRef.current = [];
            setReading(null);
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      loop();
      setStatus("listening");
    } catch (err) {
      stop();
      setStatus(
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "denied"
          : "unsupported"
      );
    }
  }, [stop]);

  useEffect(() => {
    start();
    return stop;
  }, [start, stop]);

  const cents = reading?.cents ?? 0;
  const inTune = reading !== null && Math.abs(cents) <= 5;

  return (
    <section className="flex flex-col items-center">
      {!hideTitle && (
        <h2 className="page-title mb-5 text-xl md:mb-6 md:text-2xl">调音器</h2>
      )}
      {status === "starting" && (
        <p className="py-10 text-center font-mono text-[#737373]">···</p>
      )}
      {status === "denied" && (
        <div className="mb-4 text-center">
          <Button className="h-11" onClick={start}>
            重试
          </Button>
        </div>
      )}
      {status === "unsupported" && (
        <p className="mb-4 text-center text-[#737373]">无麦克风</p>
      )}
      {(status === "listening" ||
        status === "denied" ||
        status === "unsupported") && (
        <div className="w-full max-w-sm space-y-6">
          {status === "listening" && (
            <>
              <div className="min-h-28 py-4 text-center">
                {reading ? (
                  <p
                    className={`font-mono text-7xl font-normal md:text-8xl ${
                      inTune ? "text-[#1a1a1a]" : "text-[#1a1a1a]"
                    }`}
                  >
                    {reading.name}
                    <span className="align-super text-2xl">
                      {reading.note.replace(reading.name, "")}
                    </span>
                  </p>
                ) : (
                  <p className="pt-6 font-mono text-5xl text-[#d1d5db]">—</p>
                )}
                {reading?.stringLabel && (
                  <p className="mt-2 text-sm text-[#737373]">
                    {reading.stringLabel}
                  </p>
                )}
              </div>
              <div className="relative h-10 rounded-full border border-solid border-[#e5e5e5] bg-[#f7f7f7]">
                <span className="absolute bottom-0 top-0 left-1/2 w-px bg-[#1a1a1a]" />
                <span
                  className={`absolute bottom-2 top-2 w-1 -translate-x-1/2 rounded-full ${
                    reading
                      ? inTune
                        ? "bg-[#1a1a1a]"
                        : "bg-[#1a1a1a]"
                      : "bg-[#d1d5db]"
                  }`}
                  style={{ left: `${((cents + 50) / 100) * 100}%` }}
                />
              </div>
              <div className="flex justify-between px-1 font-mono text-xs text-[#737373]">
                <span>♭</span>
                <span className="tabular-nums">
                  {reading
                    ? `${cents > 0 ? "+" : ""}${Math.round(cents)}`
                    : "0"}
                </span>
                <span>♯</span>
              </div>
            </>
          )}
          <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
            {OPEN_STRINGS.map(([label, note, midi]) => (
              <button
                key={note}
                type="button"
                className={`min-h-14 rounded-2xl border border-solid px-1 py-2 text-center ${
                  reading?.note === note
                    ? "border-[#1a1a1a] bg-[#1a1a1a] text-[#f7f7f7]"
                    : "border-[#e5e5e5] bg-[#f7f7f7] text-[#1a1a1a]"
                }`}
                onClick={() => {
                  const ctx = ctxRef.current ?? new AudioContext();
                  ctxRef.current = ctx;
                  if (ctx.state === "suspended") void ctx.resume();
                  void playGuitarNote(ctx, midi);
                }}
              >
                <p
                  className={`text-xs ${
                    reading?.note === note ? "text-[#f7f7f7]" : "text-[#737373]"
                  }`}
                >
                  {label}
                </p>
                <p className="font-mono text-base">{note}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
