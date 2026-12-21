import { Button } from "antd";
import { useCallback, useEffect, useRef, useState } from "react";
import { playGuitarNote } from "@/utils/guitarTone";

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

function detectPitch(buf: Float32Array, sampleRate: number): number {
  const size = buf.length;
  let sum = 0;
  for (let i = 0; i < size; i++) sum += buf[i] * buf[i];
  if (Math.sqrt(sum / size) < 0.012) return -1;

  const corr = new Float32Array(size);
  for (let lag = 0; lag < size; lag++) {
    let total = 0;
    for (let i = 0; i < size - lag; i++) total += buf[i] * buf[i + lag];
    corr[lag] = total;
  }
  let d = 0;
  while (d + 1 < size && corr[d] > corr[d + 1]) d++;
  let maxVal = -1;
  let maxPos = -1;
  for (let i = d; i < size; i++) {
    if (corr[i] > maxVal) {
      maxVal = corr[i];
      maxPos = i;
    }
  }
  if (maxPos <= 0 || maxPos >= size - 1) return -1;
  const freq = sampleRate / maxPos;
  return freq > 60 && freq < 1200 ? freq : -1;
}

export function TunerPanel() {
  const [status, setStatus] = useState<Status>("starting");
  const [reading, setReading] = useState<Reading | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef(0);

  const stop = useCallback(() => {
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
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      streamRef.current = stream;
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      const loop = () => {
        analyser.getFloatTimeDomainData(buf);
        const freq = detectPitch(buf, ctx.sampleRate);
        setReading(freq > 0 ? freqToReading(freq) : null);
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
    if (!document.hidden) void start();
    const onHide = () => {
      if (document.hidden) {
        stop();
        setReading(null);
        setStatus("starting");
        return;
      }
      void start();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      stop();
    };
  }, [start, stop]);

  const cents = reading?.cents ?? 0;
  const inTune = reading !== null && Math.abs(cents) <= 5;

  return (
    <section className="flex flex-col items-center">
      <h2 className="page-title mb-5 text-xl md:mb-6 md:text-2xl">调音器</h2>
      {status === "starting" && (
        <p className="py-10 text-center font-mono text-[#8a8880]">···</p>
      )}
      {status === "denied" && (
        <div className="mb-4 text-center">
          <Button className="h-11" onClick={start}>
            重试
          </Button>
        </div>
      )}
      {status === "unsupported" && (
        <p className="mb-4 text-center text-[#8a8880]">无麦克风</p>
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
                      inTune ? "text-[#f54e00]" : "text-[#26251e]"
                    }`}
                  >
                    {reading.name}
                    <span className="align-super text-2xl">
                      {reading.note.replace(reading.name, "")}
                    </span>
                  </p>
                ) : (
                  <p className="pt-6 font-mono text-5xl text-[#c4c2ba]">—</p>
                )}
                {reading?.stringLabel && (
                  <p className="mt-2 text-sm text-[#8a8880]">
                    {reading.stringLabel}
                  </p>
                )}
              </div>
              <div className="relative h-10 rounded-full border border-solid border-[#e6e5e0] bg-[#f7f7f4]">
                <span className="absolute bottom-0 top-0 left-1/2 w-px bg-[#26251e]" />
                <span
                  className={`absolute bottom-2 top-2 w-1 -translate-x-1/2 rounded-full ${
                    reading
                      ? inTune
                        ? "bg-[#f54e00]"
                        : "bg-[#26251e]"
                      : "bg-[#c4c2ba]"
                  }`}
                  style={{ left: `${((cents + 50) / 100) * 100}%` }}
                />
              </div>
              <div className="flex justify-between px-1 font-mono text-xs text-[#8a8880]">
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
                    ? "border-[#26251e] bg-[#26251e] text-[#f7f7f4]"
                    : "border-[#e6e5e0] bg-[#f7f7f4] text-[#26251e]"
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
                    reading?.note === note ? "text-[#f2f1ed]" : "text-[#8a8880]"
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
