import { Button } from "antd";
import Head from "next/head";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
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

export default function TunerPage() {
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
    start();
    return stop;
  }, [start, stop]);

  const cents = reading?.cents ?? 0;
  const inTune = reading !== null && Math.abs(cents) <= 5;

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <Head>
        <title>调音器</title>
      </Head>
      <h1 className="mb-8 text-center text-3xl font-bold">调音器</h1>
      {status === "starting" && (
        <p className="text-center text-gray-500">正在打开麦克风…</p>
      )}
      {status === "denied" && (
        <div className="space-y-4 text-center">
          <p>麦克风权限被拒绝了。参考音仍可点击下方空弦播放。</p>
          <Button onClick={start}>重试麦克风</Button>
        </div>
      )}
      {status === "unsupported" && (
        <p className="text-center">这个浏览器没法用麦克风。仍可播放参考音。</p>
      )}
      {(status === "listening" ||
        status === "denied" ||
        status === "unsupported") && (
        <div className="mt-6 space-y-6">
          {status === "listening" && (
            <>
              <div className="min-h-24 text-center">
                {reading ? (
                  <p className={`text-7xl ${inTune ? "text-green-700" : ""}`}>
                    {reading.name}
                    <span className="align-super text-2xl">
                      {reading.note.replace(reading.name, "")}
                    </span>
                  </p>
                ) : (
                  <p className="pt-8 text-gray-400">弹一根弦</p>
                )}
                {reading?.stringLabel && (
                  <p className="text-sm text-gray-500">{reading.stringLabel}</p>
                )}
              </div>
              <div className="relative h-12 border border-stone-300">
                <span className="absolute bottom-0 top-0 left-1/2 w-px bg-stone-900" />
                <span
                  className={`absolute bottom-1 top-1 w-1 -translate-x-1/2 ${reading ? "bg-stone-900" : "bg-transparent"}`}
                  style={{ left: `${((cents + 50) / 100) * 100}%` }}
                />
              </div>
            </>
          )}
          <div className="grid grid-cols-6 border border-stone-200 text-center">
            {OPEN_STRINGS.map(([label, note, midi]) => (
              <button
                key={note}
                type="button"
                className="border-r border-stone-200 py-3 last:border-r-0"
                onClick={() => {
                  const ctx = ctxRef.current ?? new AudioContext();
                  ctxRef.current = ctx;
                  if (ctx.state === "suspended") void ctx.resume();
                  void playGuitarNote(ctx, midi);
                }}
              >
                <p className="text-[10px] text-gray-500">{label} 弦</p>
                <p className={reading?.note === note ? "font-medium" : ""}>
                  {note}
                </p>
              </button>
            ))}
          </div>
          <p className="text-center text-xs text-gray-500">
            参考音来自 FreePats 古典吉他录音，CC0。
          </p>
        </div>
      )}
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common"])),
  },
});
