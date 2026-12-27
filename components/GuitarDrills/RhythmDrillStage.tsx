import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  OPEN_CHORDS,
  OPEN_STRING_MIDI,
  RHYTHM_PATTERNS,
  type RhythmStep,
} from "@/constants/guitarDrills";
import { playGuitarNote } from "@/utils/guitarTone";
import { DrillTransportBar } from "./DrillTransportBar";

const STRUM_CHORD_OPTIONS = OPEN_CHORDS.filter((c) =>
  ["C", "G", "Am", "Em", "D"].includes(c.id)
);

function playClickSound(ctx: AudioContext, accent: boolean) {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(accent ? 1120 : 800, now);
  osc.frequency.exponentialRampToValueAtTime(accent ? 740 : 520, now + 0.028);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(accent ? 0.25 : 0.14, now + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.045);
}

function playMuteScratch(ctx: AudioContext) {
  const now = ctx.currentTime;
  const bufferSize = Math.floor(ctx.sampleRate * 0.045);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1800;
  filter.Q.value = 1.1;
  const gain = ctx.createGain();
  gain.gain.value = 0.22;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(now);
}

function StrumArrow({
  kind,
  active,
}: {
  kind: RhythmStep["kind"];
  active: boolean;
}) {
  if (kind === "mute") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={active ? "2.4" : "1.8"}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`h-11 w-11 ${active ? "text-[#1a1a1a]" : "text-[#737373]"}`}
        aria-hidden
      >
        <path d="M7 7l10 10" />
        <path d="M17 7L7 17" />
      </svg>
    );
  }

  const isDown = kind === "down" || kind === "ghost-down";
  const isGhost = kind === "ghost-down" || kind === "ghost-up";

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={isGhost ? "1.4" : active ? "2.6" : "2"}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={isGhost ? "3 3" : undefined}
      className={`h-12 w-10 transition-colors ${
        isGhost
          ? active
            ? "text-[#a3a3a3]"
            : "text-[#d0d0d0]"
          : active
            ? "text-[#1a1a1a]"
            : "text-[#737373]"
      }`}
      aria-hidden
    >
      {isDown ? (
        <>
          <path d="M12 4v15" />
          <path d="M7 14l5 5 5-5" />
        </>
      ) : (
        <>
          <path d="M12 20V5" />
          <path d="M7 10l5-5 5 5" />
        </>
      )}
    </svg>
  );
}

export function RhythmDrillStage() {
  const [patternId, setPatternId] = useState("folk");
  const [chordId, setChordId] = useState("C");
  const [bpm, setBpm] = useState(80);
  const [playing, setPlaying] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [clickOn, setClickOn] = useState(true);
  const [guitarOn, setGuitarOn] = useState(true);

  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);

  const pattern = useMemo(
    () => RHYTHM_PATTERNS.find((p) => p.id === patternId) ?? RHYTHM_PATTERNS[2],
    [patternId]
  );
  const chord = useMemo(
    () =>
      STRUM_CHORD_OPTIONS.find((c) => c.id === chordId) ??
      STRUM_CHORD_OPTIONS[0],
    [chordId]
  );

  const stateRef = useRef({ pattern, chord, bpm, clickOn, guitarOn });
  stateRef.current = { pattern, chord, bpm, clickOn, guitarOn };

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  }, []);

  useEffect(() => {
    setStepIdx(0);
  }, [patternId]);

  useEffect(() => {
    return () => {
      stop();
      ctxRef.current?.close().catch(() => undefined);
      ctxRef.current = null;
    };
  }, [stop]);

  const scheduleStep = useCallback((idx: number) => {
    const s = stateRef.current;
    const step = s.pattern.steps[idx % s.pattern.steps.length];
    setStepIdx(idx % s.pattern.steps.length);

    if (!ctxRef.current) ctxRef.current = new AudioContext();
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);

    if (s.clickOn && (idx % s.pattern.subdivision === 0 || step.accent)) {
      playClickSound(ctx, Boolean(step.accent));
    }

    if (s.guitarOn) {
      if (step.kind === "mute") {
        playMuteScratch(ctx);
      } else if (step.kind === "down" || step.kind === "up") {
        const activeStrings = s.chord.frets
          .map((fret, i) => (fret !== null ? OPEN_STRING_MIDI[i] + fret : null))
          .filter((n): n is number => n !== null);
        const ordered =
          step.kind === "down" ? activeStrings : [...activeStrings].reverse();
        ordered.forEach((midi, n) => {
          window.setTimeout(() => void playGuitarNote(ctx, midi), n * 16);
        });
      } else if (step.kind === "pluck" && step.stringNum !== undefined) {
        const stringIdx =
          step.stringNum === "T" ? s.chord.bassStringIdx : 6 - step.stringNum;
        const fret = s.chord.frets[stringIdx] ?? 0;
        void playGuitarNote(ctx, OPEN_STRING_MIDI[stringIdx] + fret);
      }
    }

    const stepMs = (60 / s.bpm / s.pattern.subdivision) * 1000;
    timerRef.current = window.setTimeout(
      () => scheduleStep((idx + 1) % s.pattern.steps.length),
      stepMs
    );
  }, []);

  const toggle = useCallback(() => {
    if (playing) {
      stop();
      return;
    }
    setPlaying(true);
    scheduleStep(stepIdx);
  }, [playing, scheduleStep, stepIdx, stop]);

  const activeStep = pattern.steps[stepIdx % pattern.steps.length];
  const resolvedBassString = 6 - chord.bassStringIdx;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      {/* 7 枚符号胶囊 */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {RHYTHM_PATTERNS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setPatternId(item.id)}
            aria-pressed={patternId === item.id}
            className={`h-8 rounded-full border-0 px-3 text-xs tabular-nums transition-colors ${
              patternId === item.id
                ? "bg-[#1a1a1a] text-white"
                : "bg-[#f7f7f7] text-[#737373] hover:text-[#1a1a1a]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 中央纯视觉律动舞台 */}
      <div className="rounded-3xl bg-[#f7f7f7] px-3 py-6 md:px-6">
        {pattern.isArpeggio ? (
          /* 分解和弦：横向 6 弦画布标 P/i/m/a 与动态低音 T */
          <div className="space-y-4">
            <div className="flex justify-center gap-1.5">
              {STRUM_CHORD_OPTIONS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setChordId(c.id)}
                  className={`h-7 rounded-full border border-solid px-3 text-xs ${
                    chordId === c.id
                      ? "border-[#1a1a1a] bg-white text-[#1a1a1a]"
                      : "border-[#ececec] bg-transparent text-[#737373]"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="space-y-0">
              {([1, 2, 3, 4, 5, 6] as const).map((stringNum, sIdx) => {
                const width = 1 + sIdx * 0.3;
                return (
                  <div
                    key={stringNum}
                    className="relative grid h-9 grid-cols-[20px_repeat(8,1fr)] items-center"
                  >
                    <span className="font-mono text-[11px] tabular-nums text-[#a3a3a3]">
                      {stringNum}
                    </span>
                    <span
                      aria-hidden
                      className="pointer-events-none absolute left-[20px] right-0 top-1/2 -translate-y-1/2 bg-[#d0d0d0]"
                      style={{ height: `${width}px` }}
                    />
                    {pattern.steps.map((step, i) => {
                      const targetString =
                        step.stringNum === "T"
                          ? resolvedBassString
                          : step.stringNum;
                      const match = targetString === stringNum;
                      const isCurrent = playing && stepIdx === i;
                      return (
                        <div
                          key={i}
                          className="relative z-10 flex items-center justify-center"
                        >
                          {match && (
                            <span
                              className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] transition-colors ${
                                isCurrent
                                  ? "bg-[#1a1a1a] text-white"
                                  : "border border-solid border-[#a3a3a3] bg-white text-[#1a1a1a]"
                              }`}
                            >
                              {step.rightFinger}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* 扫弦 / 切音：大号实心粗黑与虚线浅灰钟摆箭头 */
          <div className="flex flex-col items-center gap-6">
            <div className="flex h-24 items-center justify-center">
              <div className="flex flex-col items-center gap-1">
                <StrumArrow kind={activeStep.kind} active={playing} />
                <span className="font-mono text-xs tabular-nums text-[#737373]">
                  {activeStep.label}
                </span>
              </div>
            </div>

            <div
              className="grid w-full gap-1"
              style={{
                gridTemplateColumns: `repeat(${pattern.steps.length}, minmax(0, 1fr))`,
              }}
            >
              {pattern.steps.map((step, i) => {
                const isCurrent = stepIdx === i;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setStepIdx(i)}
                    className={`flex flex-col items-center justify-center rounded-2xl border-0 py-2 transition-colors ${
                      isCurrent
                        ? "bg-white ring-1 ring-[#1a1a1a]"
                        : "bg-transparent"
                    }`}
                  >
                    <div className="scale-75">
                      <StrumArrow kind={step.kind} active={isCurrent} />
                    </div>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isCurrent
                          ? "font-medium text-[#1a1a1a]"
                          : "text-[#a3a3a3]"
                      }`}
                    >
                      {step.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 节拍/琴声双纯图标开关 + 共用底栏 */}
      <DrillTransportBar
        bpm={bpm}
        onBpmChange={setBpm}
        playing={playing}
        onToggle={toggle}
        activityKey="rhythm"
        extraControl={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setClickOn((v) => !v)}
              aria-label="节拍音"
              aria-pressed={clickOn}
              className={`flex h-9 w-9 items-center justify-center rounded-full border border-solid ${
                clickOn
                  ? "border-[#1a1a1a] bg-white text-[#1a1a1a]"
                  : "border-[#e5e5e5] bg-white text-[#d0d0d0]"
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
                <path d="M8 20L10.6 4.5H13.4L16 20H8Z" />
                <path d="M12 16L15.2 9.5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setGuitarOn((v) => !v)}
              aria-label="吉他音"
              aria-pressed={guitarOn}
              className={`flex h-9 w-9 items-center justify-center rounded-full border border-solid ${
                guitarOn
                  ? "border-[#1a1a1a] bg-white text-[#1a1a1a]"
                  : "border-[#e5e5e5] bg-white text-[#d0d0d0]"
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
                <path d="M9 18V6l10-2v12" />
                <circle cx="6.5" cy="18" r="2.5" />
                <circle cx="16.5" cy="16" r="2.5" />
              </svg>
            </button>
          </div>
        }
      />
    </div>
  );
}
