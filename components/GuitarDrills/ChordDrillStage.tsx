import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  OPEN_CHORDS,
  OPEN_STRING_MIDI,
  getChordAnchorStrings,
  type ChordDiagramData,
} from "@/constants/guitarDrills";
import { playGuitarNote } from "@/utils/guitarTone";
import { DrillTransportBar } from "./DrillTransportBar";

function VerticalChordSvg({
  chord,
  anchors = [],
  active = false,
  upcoming = false,
  onPluckString,
}: {
  chord: ChordDiagramData;
  anchors?: number[];
  active?: boolean;
  upcoming?: boolean;
  onPluckString?: (midi: number) => void;
}) {
  const width = 180;
  const height = 216;
  const left = 24;
  const top = 42;
  const colW = 26;
  const rowH = 34;
  const frets = [1, 2, 3, 4];

  return (
    <div
      className={`flex flex-col items-center rounded-3xl border-2 border-solid bg-[#f7f7f7] px-3 pb-4 pt-3 transition-colors ${
        active
          ? "border-[#1a1a1a]"
          : upcoming
            ? "border-[#ececec] border-t-[#1a1a1a]"
            : "border-transparent"
      }`}
    >
      <div className="mb-1 text-lg font-medium text-[#1a1a1a]">
        {chord.label}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full max-w-[176px] select-none"
        role="img"
        aria-label={`${chord.label} 和弦图`}
      >
        {/* 粗黑琴枕 */}
        <line
          x1={left - 1}
          y1={top}
          x2={left + colW * 5 + 1}
          y2={top}
          stroke="#1a1a1a"
          strokeWidth="4.5"
          strokeLinecap="square"
        />

        {/* 品丝 */}
        {frets.map((f) => (
          <line
            key={f}
            x1={left}
            y1={top + f * rowH}
            x2={left + colW * 5}
            y2={top + f * rowH}
            stroke="#d0d0d0"
            strokeWidth="1.2"
          />
        ))}

        {/* 6 根纵弦（6弦在左，1弦在右） */}
        {[0, 1, 2, 3, 4, 5].map((sIdx) => {
          const x = left + sIdx * colW;
          const strokeW = 2.2 - sIdx * 0.24;
          const fret = chord.frets[sIdx];
          return (
            <g
              key={sIdx}
              className="cursor-pointer"
              onClick={() => {
                if (fret !== null && onPluckString) {
                  onPluckString(OPEN_STRING_MIDI[sIdx] + fret);
                }
              }}
            >
              {/* 扩大点击热区 */}
              <rect
                x={x - colW / 2}
                y={top - 24}
                width={colW}
                height={rowH * 4 + 28}
                fill="transparent"
              />
              <line
                x1={x}
                y1={top}
                x2={x}
                y2={top + rowH * 4}
                stroke="#a3a3a3"
                strokeWidth={strokeW}
              />
              {/* × 闷音 / ○ 空弦 */}
              {fret === null && (
                <text
                  x={x}
                  y={top - 12}
                  textAnchor="middle"
                  fontSize="13"
                  fill="#a3a3a3"
                >
                  ×
                </text>
              )}
              {fret === 0 && (
                <circle
                  cx={x}
                  cy={top - 16}
                  r="4.5"
                  fill="none"
                  stroke="#737373"
                  strokeWidth="1.6"
                />
              )}
            </g>
          );
        })}

        {/* 实心横按条 */}
        {chord.barre && (
          <rect
            x={left + chord.barre.fromString * colW - 10}
            y={top + (chord.barre.fret - 0.5) * rowH - 9}
            width={(chord.barre.toString - chord.barre.fromString) * colW + 20}
            height="18"
            rx="9"
            fill="#1a1a1a"
          />
        )}

        {/* 按弦圆点与指法数字 */}
        {chord.frets.map((fret, sIdx) => {
          if (fret === null || fret <= 0) return null;
          const x = left + sIdx * colW;
          const y = top + (fret - 0.5) * rowH;
          const isAnchor = anchors.includes(sIdx);
          const inBarre =
            chord.barre &&
            chord.barre.fret === fret &&
            sIdx >= chord.barre.fromString &&
            sIdx <= chord.barre.toString;
          const finger = chord.fingers[sIdx];

          return (
            <g
              key={`dot-${sIdx}`}
              className="cursor-pointer"
              onClick={() => onPluckString?.(OPEN_STRING_MIDI[sIdx] + fret)}
            >
              {isAnchor && (
                <circle
                  cx={x}
                  cy={y}
                  r="13.5"
                  fill="none"
                  stroke="#a3a3a3"
                  strokeWidth="1.6"
                />
              )}
              {!inBarre && <circle cx={x} cy={y} r="9.5" fill="#1a1a1a" />}
              {finger > 0 && (
                <text
                  x={x}
                  y={y + 4}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="500"
                  fill="#ffffff"
                >
                  {finger}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ChordDrillStage() {
  const [compareMode, setCompareMode] = useState(false);
  const [primaryId, setPrimaryId] = useState("C");
  const [secondaryId, setSecondaryId] = useState("Am");
  const [pickSlot, setPickSlot] = useState<"a" | "b">("b");
  const [bpm, setBpm] = useState(60);
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(0); // 0..7 (前 4 拍 A，后 4 拍 B)

  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;

  const chordA = useMemo(
    () => OPEN_CHORDS.find((c) => c.id === primaryId) ?? OPEN_CHORDS[0],
    [primaryId]
  );
  const chordB = useMemo(
    () => OPEN_CHORDS.find((c) => c.id === secondaryId) ?? OPEN_CHORDS[2],
    [secondaryId]
  );

  const anchors = useMemo(
    () => (compareMode ? getChordAnchorStrings(chordA, chordB) : []),
    [chordA, chordB, compareMode]
  );

  const getCtx = useCallback(() => {
    if (!ctxRef.current) ctxRef.current = new AudioContext();
    if (ctxRef.current.state === "suspended") {
      void ctxRef.current.resume().catch(() => undefined);
    }
    return ctxRef.current;
  }, []);

  const strumChord = useCallback(
    (chord: ChordDiagramData) => {
      const ctx = getCtx();
      let delay = 0;
      for (let i = 0; i < 6; i++) {
        const fret = chord.frets[i];
        if (fret === null) continue;
        const midi = OPEN_STRING_MIDI[i] + fret;
        const scheduledDelay = delay;
        window.setTimeout(() => {
          void playGuitarNote(ctx, midi);
        }, scheduledDelay);
        delay += 26;
      }
    },
    [getCtx]
  );

  const pluckMidi = useCallback(
    (midi: number) => {
      void playGuitarNote(getCtx(), midi);
    },
    [getCtx]
  );

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
    setBeat(0);
  }, []);

  useEffect(() => {
    return () => {
      stop();
      ctxRef.current?.close().catch(() => undefined);
      ctxRef.current = null;
    };
  }, [stop]);

  const chordARef = useRef(chordA);
  const chordBRef = useRef(chordB);
  const compareRef = useRef(compareMode);
  chordARef.current = chordA;
  chordBRef.current = chordB;
  compareRef.current = compareMode;

  const tickLoop = useCallback(
    (b: number) => {
      setBeat(b);
      if (b === 0) {
        strumChord(chordARef.current);
      } else if (compareRef.current && b === 4) {
        strumChord(chordBRef.current);
      } else if (!compareRef.current && b === 4) {
        strumChord(chordARef.current);
      }
      const next = (b + 1) % 8;
      timerRef.current = window.setTimeout(
        () => tickLoop(next),
        (60 / bpmRef.current) * 1000
      );
    },
    [strumChord]
  );

  const togglePlay = useCallback(() => {
    if (playing) {
      stop();
      return;
    }
    setPlaying(true);
    tickLoop(0);
  }, [playing, stop, tickLoop]);

  const handleSelectChord = (chord: ChordDiagramData) => {
    strumChord(chord);
    if (!compareMode) {
      setPrimaryId(chord.id);
      return;
    }
    if (pickSlot === "a") {
      setPrimaryId(chord.id);
      setPickSlot("b");
    } else {
      setSecondaryId(chord.id);
      setPickSlot("a");
    }
  };

  const isAActive = playing && (!compareMode || beat < 4);
  const isBActive = playing && compareMode && beat >= 4;
  // 提前半拍（第 4 拍 / 第 8 拍）点亮下一待切和弦顶边 2px #1a1a1a
  const isAUpcoming = playing && compareMode && beat === 7;
  const isBUpcoming = playing && compareMode && beat === 3;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-4">
      {/* 5×2（桌面单行 10 格）常用吉他和弦胶囊 + ⇄ 对比开关 */}
      <div className="flex items-start gap-2">
        <div className="grid flex-1 grid-cols-5 gap-1.5 md:grid-cols-10">
          {OPEN_CHORDS.map((chord) => {
            const selected =
              chord.id === primaryId ||
              (compareMode && chord.id === secondaryId);
            return (
              <button
                key={chord.id}
                type="button"
                onClick={() => handleSelectChord(chord)}
                className={`h-9 rounded-full border-0 text-xs font-medium transition-colors ${
                  selected
                    ? "bg-[#1a1a1a] text-white"
                    : "bg-[#f7f7f7] text-[#737373] hover:text-[#1a1a1a]"
                }`}
              >
                {chord.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setCompareMode((v) => !v);
            setPickSlot("b");
          }}
          aria-label="双和弦对比"
          aria-pressed={compareMode}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-solid text-sm transition-colors ${
            compareMode
              ? "border-[#1a1a1a] bg-[#1a1a1a] text-white"
              : "border-[#e5e5e5] bg-white text-[#1a1a1a]"
          }`}
        >
          ⇄
        </button>
      </div>

      {/* 竖版吉他和弦图 */}
      {compareMode ? (
        <div className="grid grid-cols-2 gap-3">
          <VerticalChordSvg
            chord={chordA}
            anchors={anchors}
            active={isAActive}
            upcoming={isAUpcoming}
            onPluckString={pluckMidi}
          />
          <VerticalChordSvg
            chord={chordB}
            anchors={anchors}
            active={isBActive}
            upcoming={isBUpcoming}
            onPluckString={pluckMidi}
          />
        </div>
      ) : (
        <div className="mx-auto w-full max-w-[240px]">
          <VerticalChordSvg
            chord={chordA}
            active={isAActive}
            onPluckString={pluckMidi}
          />
        </div>
      )}

      {/* 4 拍小节灯 */}
      <div className="flex justify-center gap-2" aria-hidden>
        {[0, 1, 2, 3].map((b) => (
          <span
            key={b}
            className={`h-2 w-2 rounded-full ${
              playing && beat % 4 === b ? "bg-[#1a1a1a]" : "bg-[#e5e5e5]"
            }`}
          />
        ))}
      </div>

      <DrillTransportBar
        bpm={bpm}
        onBpmChange={setBpm}
        playing={playing}
        onToggle={togglePlay}
        activityKey="chord"
      />
    </div>
  );
}
