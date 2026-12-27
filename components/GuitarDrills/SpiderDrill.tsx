import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  SPIDER_PATTERNS,
  SPIDER_POSITIONS,
  buildSpiderSequence,
  type SpiderPatternId,
} from "@/constants/guitarDrills";
import { midiToFreq } from "@/utils/guitarTone";
import { DrillTransportBar } from "./DrillTransportBar";

function playFretTone(ctx: AudioContext, midi: number) {
  const now = ctx.currentTime;
  const freq = midiToFreq(midi);
  const osc = ctx.createOscillator();
  const body = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const bodyGain = ctx.createGain();

  osc.type = "triangle";
  body.type = "sine";
  osc.frequency.setValueAtTime(freq, now);
  body.frequency.setValueAtTime(freq * 2, now);
  bodyGain.gain.setValueAtTime(0.18, now);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(Math.min(3600, freq * 6), now);
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(360, freq * 2),
    now + 0.25
  );

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.28, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

  osc.connect(filter);
  body.connect(bodyGain);
  bodyGain.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  body.start(now);
  osc.stop(now + 0.36);
  body.stop(now + 0.36);
}

const STRING_WIDTHS = [1, 1.3, 1.6, 1.9, 2.2, 2.5] as const; // 1弦在上 .. 6弦在下

export function SpiderDrill() {
  const [patternId, setPatternId] = useState<SpiderPatternId>("1234");
  const [startFret, setStartFret] = useState<number>(1);
  const [bpm, setBpm] = useState(60);
  const [playing, setPlaying] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [muted, setMuted] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const bpmRef = useRef(bpm);
  const mutedRef = useRef(muted);
  bpmRef.current = bpm;
  mutedRef.current = muted;

  const sequence = useMemo(
    () => buildSpiderSequence(patternId, startFret),
    [patternId, startFret]
  );
  const seqRef = useRef(sequence);
  seqRef.current = sequence;

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stop();
      ctxRef.current?.close().catch(() => undefined);
      ctxRef.current = null;
    };
  }, [stop]);

  useEffect(() => {
    setStepIdx(0);
  }, [patternId, startFret]);

  const scheduleNext = useCallback((currentIndex: number) => {
    const seq = seqRef.current;
    const step = seq[currentIndex % seq.length];
    setStepIdx(step.index);

    if (!mutedRef.current) {
      if (!ctxRef.current) ctxRef.current = new AudioContext();
      const ctx = ctxRef.current;
      if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
      playFretTone(ctx, step.midi);
    }

    const intervalMs = (60 / bpmRef.current) * 1000;
    timerRef.current = window.setTimeout(() => {
      scheduleNext((currentIndex + 1) % seq.length);
    }, intervalMs);
  }, []);

  const toggle = useCallback(() => {
    if (playing) {
      stop();
      return;
    }
    setPlaying(true);
    scheduleNext(stepIdx);
  }, [playing, scheduleNext, stepIdx, stop]);

  const current = sequence[stepIdx % sequence.length];
  const frets = [startFret, startFret + 1, startFret + 2, startFret + 3];
  const strings = [1, 2, 3, 4, 5, 6] as const; // 横向：1 弦在上，6 弦在下

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      {/* 两行极简胶囊 */}
      <div className="flex flex-col items-center gap-2">
        <div className="flex flex-wrap justify-center gap-1.5">
          {SPIDER_PATTERNS.map((pattern) => (
            <button
              key={pattern.id}
              type="button"
              onClick={() => setPatternId(pattern.id)}
              aria-pressed={patternId === pattern.id}
              className={`h-8 rounded-full border-0 px-3.5 text-xs tabular-nums transition-colors ${
                patternId === pattern.id
                  ? "bg-[#1a1a1a] text-white"
                  : "bg-[#f7f7f7] text-[#737373] hover:text-[#1a1a1a]"
              }`}
            >
              {pattern.label}
            </button>
          ))}
        </div>

        <div className="flex justify-center gap-1.5">
          {SPIDER_POSITIONS.map((pos) => (
            <button
              key={pos.id}
              type="button"
              onClick={() => setStartFret(pos.startFret)}
              aria-pressed={startFret === pos.startFret}
              className={`h-7 rounded-full border border-solid px-3 font-mono text-xs tabular-nums transition-colors ${
                startFret === pos.startFret
                  ? "border-[#1a1a1a] bg-white text-[#1a1a1a]"
                  : "border-[#ececec] bg-transparent text-[#737373]"
              }`}
            >
              {pos.label}
            </button>
          ))}
        </div>
      </div>

      {/* 横向 1 上 6 下指板画布 */}
      <div className="rounded-3xl bg-[#f7f7f7] px-3 py-5 md:px-6">
        {/* 顶部品号 */}
        <div className="mb-2 grid grid-cols-[24px_repeat(4,1fr)] items-center text-center font-mono text-[11px] tabular-nums text-[#737373]">
          <span />
          {frets.map((fret) => (
            <span key={fret}>{fret}</span>
          ))}
        </div>

        {/* 6 条横弦 */}
        <div className="relative space-y-0">
          {strings.map((stringNum, sIdx) => {
            const lineWidth = STRING_WIDTHS[sIdx];
            return (
              <div
                key={stringNum}
                className="relative grid h-11 grid-cols-[24px_repeat(4,1fr)] items-center"
              >
                <span className="font-mono text-[11px] tabular-nums text-[#a3a3a3]">
                  {stringNum}
                </span>

                {/* 贯穿 4 品的琴弦线 */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute left-[24px] right-0 top-1/2 -translate-y-1/2 bg-[#d0d0d0]"
                  style={{ height: `${lineWidth}px` }}
                />

                {frets.map((fret) => {
                  const isActive =
                    current.stringNum === stringNum && current.fret === fret;
                  const heldItem = current.held.find(
                    (h) => h.stringNum === stringNum && h.fret === fret
                  );
                  const isPreview =
                    current.nextPreview?.stringNum === stringNum &&
                    current.nextPreview?.fret === fret;

                  return (
                    <div
                      key={fret}
                      className="relative flex h-full items-center justify-center border-0 border-r border-solid border-r-[#e5e5e5] first:border-l"
                    >
                      {isActive && (
                        <span className="z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[#1a1a1a] text-sm font-medium tabular-nums text-white transition-transform">
                          {current.finger}
                        </span>
                      )}
                      {!isActive && heldItem && (
                        <span className="z-10 flex h-7 w-7 items-center justify-center rounded-full border border-solid border-[#a3a3a3] bg-white text-xs tabular-nums text-[#737373]">
                          {heldItem.finger}
                        </span>
                      )}
                      {!isActive && !heldItem && isPreview && (
                        <span
                          aria-hidden
                          className="z-10 flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-[#737373] bg-[#f7f7f7]/80 text-[11px] tabular-nums text-[#737373]"
                        >
                          {current.nextPreview?.finger}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* 正下方节拍指示与行进方向 */}
        <div className="mt-4 flex items-center justify-center gap-4 text-xs tabular-nums text-[#737373]">
          <div className="flex items-center gap-2">
            {[0, 1, 2, 3].map((beat) => (
              <span
                key={beat}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] ${
                  current.stepInString === beat
                    ? "bg-[#1a1a1a] text-white"
                    : "bg-white text-[#a3a3a3]"
                }`}
              >
                {beat + 1}
              </span>
            ))}
          </div>
          <span
            className="font-mono text-sm text-[#1a1a1a]"
            aria-label={current.direction === "up" ? "向细弦" : "向粗弦"}
          >
            {current.direction === "up" ? "↑" : "↓"}
          </span>
        </div>
      </div>

      {/* 共用无框胶囊底栏 */}
      <DrillTransportBar
        bpm={bpm}
        onBpmChange={setBpm}
        playing={playing}
        onToggle={toggle}
        activityKey="fretboard"
        extraControl={
          <button
            type="button"
            onClick={() => setMuted((v) => !v)}
            aria-label={muted ? "开启声音" : "静音"}
            aria-pressed={muted}
            className={`flex h-10 w-10 items-center justify-center rounded-full border border-solid ${
              muted
                ? "border-[#e5e5e5] bg-white text-[#a3a3a3]"
                : "border-[#1a1a1a] bg-white text-[#1a1a1a]"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
              aria-hidden
            >
              <path d="M11 5L6 9H3v6h3l5 4V5z" />
              {muted ? (
                <path d="M16 9l5 6m0-6l-5 6" />
              ) : (
                <path d="M16 8.5a5 5 0 0 1 0 7" />
              )}
            </svg>
          </button>
        }
      />
    </div>
  );
}
