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

const CLARITY_GATE = 0.35;
const HISTORY_SIZE = 7;
const READING_HOLD_MS = 220;
// 25Hz 刷新，保证拨弦后读数即时跟上
const DETECT_INTERVAL_MS = 40;
// 显示节流，避免指针和读数高频抖动
const UI_INTERVAL_MS = 120;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

export function TunerPanel({
  hideTitle = false,
  slim = false,
  onToggle,
}: {
  hideTitle?: boolean;
  /** 细条形态：一行展示音名/偏差/弦，检测循环照常运行 */
  slim?: boolean;
  /** 提供时在细条显示"展开"、在完整面板显示"收起" */
  onToggle?: () => void;
}) {
  const [status, setStatus] = useState<Status>("starting");
  const [reading, setReading] = useState<Reading | null>(null);
  const [level, setLevel] = useState(0);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef(0);
  const cancelledRef = useRef(false);
  const historyRef = useRef<number[]>([]);
  const lastValidAtRef = useRef(0);
  const lastDetectAtRef = useRef(0);
  const lastUiAtRef = useRef(0);
  const levelRef = useRef(0);
  const readingRef = useRef<Reading | null>(null);
  // 每次 start 发一个递增令牌，并发 start 中只有最后一次生效，
  // 防止双击"开启麦克风"时先到的流被覆盖、轨道永不停止
  const startTokenRef = useRef(0);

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
    const token = ++startTokenRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      if (cancelledRef.current || token !== startTokenRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      ctxRef.current?.close().catch(() => undefined);
      streamRef.current = stream;
      historyRef.current = [];
      lastValidAtRef.current = 0;
      lastUiAtRef.current = 0;
      levelRef.current = 0;
      readingRef.current = null;
      setLevel(0);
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
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
          const instant = Math.min(1, Math.sqrt(sum / buf.length) * 12);
          levelRef.current = levelRef.current * 0.75 + instant * 0.25;
          const pitch = detectPitch(buf, ctx.sampleRate);
          if (pitch && pitch.clarity >= CLARITY_GATE) {
            const history = historyRef.current;
            history.push(pitch.freq);
            if (history.length > HISTORY_SIZE) history.shift();
            lastValidAtRef.current = now;
            const next = freqToReading(median(history));
            const prev = readingRef.current;
            if (prev?.note === next.note) {
              next.cents = Math.round(prev.cents * 0.5 + next.cents * 0.5);
            }
            readingRef.current = next;
          } else if (now - lastValidAtRef.current > READING_HOLD_MS) {
            historyRef.current = [];
            readingRef.current = null;
            setReading(null);
          }
          if (now - lastUiAtRef.current >= UI_INTERVAL_MS) {
            lastUiAtRef.current = now;
            setLevel(levelRef.current);
            if (readingRef.current) setReading(readingRef.current);
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      loop();
      setStatus("listening");
    } catch (err) {
      // 过期的 start（被更新的 start 取代或组件已卸载）不碰状态和共享资源
      if (token !== startTokenRef.current || cancelledRef.current) return;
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

  if (slim) {
    return (
      <div className="flex w-full items-center gap-3 py-2">
        <span className="w-8 font-mono text-sm tabular-nums text-[#1a1a1a]">
          {reading ? reading.note : "—"}
        </span>
        <span className="w-10 font-mono text-xs tabular-nums text-[#737373]">
          {reading ? `${cents > 0 ? "+" : ""}${cents}` : ""}
        </span>
        <div className="relative h-1 flex-1 rounded-full bg-[#ececec]">
          <span
            className={`absolute bottom-1/2 top-1/2 h-2.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left] duration-150 ease-out ${
              reading ? "bg-[#1a1a1a]" : "bg-[#d4d4d4]"
            }`}
            style={{ left: `${((cents + 50) / 100) * 100}%` }}
          />
        </div>
        <span className="w-8 text-xs text-[#a3a3a3]">
          {reading?.stringLabel ?? ""}
        </span>
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            className="shrink-0 text-xs text-[#a3a3a3] transition-colors duration-150 hover:text-[#1a1a1a]"
          >
            展开 ▸
          </button>
        )}
      </div>
    );
  }

  return (
    <section className="w-full">
      {(!hideTitle || onToggle) && (
        <div className="mb-6 flex items-center justify-between">
          {!hideTitle ? (
            <h2 className="page-title text-2xl">调音器</h2>
          ) : (
            <span />
          )}
          {onToggle && (
            <button
              type="button"
              onClick={onToggle}
              className="text-xs text-[#a3a3a3] transition-colors duration-150 hover:text-[#1a1a1a]"
            >
              收起 ▾
            </button>
          )}
        </div>
      )}

      <div className="border-b border-[#e5e5e5]" />

      <div className="flex h-32 items-end justify-between">
        <div className="flex h-full flex-col justify-end">
          <div className="flex h-20 items-end">
            {reading ? (
              <p className="font-mono text-7xl leading-none tabular-nums text-[#1a1a1a] md:text-8xl">
                {reading.name}
                <span className="align-super text-2xl">
                  {reading.note.replace(reading.name, "")}
                </span>
              </p>
            ) : (
              <p className="font-mono text-6xl leading-none text-[#d4d4d4]">
                —
              </p>
            )}
          </div>
          <p className="mt-2 h-4 text-xs tracking-widest text-[#737373]">
            {reading?.stringLabel ?? ""}
          </p>
        </div>
        <span className="font-mono text-lg tabular-nums text-[#1a1a1a]">
          {reading ? `${cents > 0 ? "+" : ""}${cents}` : ""}
        </span>
      </div>

      <div className="relative h-10 overflow-hidden rounded-[10px] border border-[#e5e5e5]">
        <span
          className="absolute left-0 top-0 h-0.5 bg-[#1a1a1a] transition-[width] duration-150 ease-out"
          style={{ width: `${Math.round(level * 100)}%` }}
        />
        <div className="absolute inset-x-0 top-1/2 h-px bg-[#e5e5e5]" />
        {[-40, -20, 0, 20, 40].map((tick) => (
          <span
            key={tick}
            className={`absolute top-0 w-px ${
              tick === 0 ? "h-full bg-[#1a1a1a]" : "h-2.5 bg-[#d4d4d4]"
            }`}
            style={{ left: `${((tick + 50) / 100) * 100}%` }}
          />
        ))}
        <span
          className={`absolute bottom-0 top-0 w-0.5 -translate-x-1/2 transition-[left] duration-150 ease-out ${
            reading ? "bg-[#1a1a1a]" : "bg-[#d4d4d4]"
          }`}
          style={{ left: `${((cents + 50) / 100) * 100}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between font-mono text-xs text-[#a3a3a3]">
        <span>♭</span>
        <span>0</span>
        <span>♯</span>
      </div>

      <div className="mt-6 h-11">
        {status === "denied" && (
          <button
            type="button"
            onClick={start}
            className="h-11 w-full rounded-[10px] bg-[#1a1a1a] text-sm text-white"
          >
            开启麦克风
          </button>
        )}
      </div>

      <div className="mt-8 border-t border-[#e5e5e5] pt-4" />
      <div className="mt-4 grid grid-cols-6 overflow-hidden rounded-[12px] border border-[#e5e5e5]">
        {OPEN_STRINGS.map(([label, note, midi]) => {
          const active = reading?.note === note;
          return (
            <button
              key={note}
              type="button"
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 border-r border-[#e5e5e5] last:border-r-0 transition-colors duration-100 ${
                active
                  ? "bg-[#1a1a1a] text-white"
                  : "bg-white text-[#1a1a1a] hover:bg-[#f7f7f7]"
              }`}
              onClick={() => {
                const ctx = ctxRef.current ?? new AudioContext();
                ctxRef.current = ctx;
                if (ctx.state === "suspended") void ctx.resume();
                void playGuitarNote(ctx, midi);
              }}
            >
              <span
                className={`text-[10px] ${
                  active ? "text-[#d4d4d4]" : "text-[#a3a3a3]"
                }`}
              >
                {label}
              </span>
              <span className="font-mono text-sm">{note}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
