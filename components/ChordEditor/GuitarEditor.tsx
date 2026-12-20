"use client";

import React, { useState, useRef } from "react";
import { Button } from "antd";

import { Note } from "./index";
import { InstrumentData } from "@/typings/chordEditor";
import {
  getNoteByStringAndFret,
  getScaleDegree,
  playChord,
} from "@/utils/calc";
import { LeftOutlined, RightOutlined } from "@ant-design/icons";
import { isMobile } from "@/utils/env";

// 定义吉他标准调弦（带八度信息）
const GUITAR_TUNING: Note[] = [
  { name: "E", octave: 2 }, // 6弦（最低音）
  { name: "A", octave: 2 }, // 5弦
  { name: "D", octave: 3 }, // 4弦
  { name: "G", octave: 3 }, // 3弦
  { name: "B", octave: 3 }, // 2弦
  { name: "E", octave: 4 }, // 1弦（最高音）
];

// 获取最低音弦索引
const getLowestNoteIndex = (notes: Array<{ string: number; fret: number }>) => {
  if (notes.length === 0) return null;
  return notes.reduce((lowest, current) =>
    current.string < lowest.string ? current : lowest
  ).string;
};

interface GuitarEditorProps {
  instrumentData: InstrumentData;
  onDataChange: (data: Partial<InstrumentData>) => void;
  fretRange: { start: number; end: number };
  showNoteName?: boolean;
  showInterval?: boolean;
  showFretBtn?: boolean;
  onDownFret?: () => void;
  onUpFret?: () => void;
}

interface GuitarNoteButtonProps {
  stringIndex: number;
  isRoot: boolean;
  text: string;
  onRootSelection: (stringIndex: number) => void;
  onPlay: (stringIndex: number) => void;
}

const GuitarNoteButton: React.FC<GuitarNoteButtonProps> = ({
  stringIndex,
  isRoot,
  text,
  onRootSelection,
  onPlay,
}) => {
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isLongPress = useRef(false);

  const start = () => {
    isLongPress.current = false;
    timerRef.current = setTimeout(() => {
      isLongPress.current = true;
      onRootSelection(stringIndex);
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate(50);
      }
    }, 500);
  };

  const end = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  return (
    <Button
      type={isRoot ? "primary" : "default"}
      className="flex-1 select-none touch-manipulation"
      size="small"
      onMouseDown={start}
      onMouseUp={end}
      onMouseLeave={end}
      onTouchStart={start}
      onTouchEnd={end}
      onTouchCancel={end}
      onClick={(e) => {
        if (isLongPress.current) return;
        onPlay(stringIndex);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
      }}
    >
      {text}
    </Button>
  );
};

export function GuitarEditor({
  instrumentData,
  onDataChange,
  fretRange,
  showNoteName = true,
  showFretBtn = true,
  showInterval = true,
  onDownFret,
  onUpFret,
}: GuitarEditorProps) {
  // 从instrumentData中提取吉他特定数据
  const selectedNotes = (instrumentData.guitarData || []) as Array<{
    string: number;
    fret: number;
  }>;
  const userSelectedRoot = instrumentData.userSelectedRoot || null;

  const setUserSelectedRoot = (root: number | null) => {
    onDataChange({ userSelectedRoot: root });
  };
  const [customTuning, setCustomTuning] = useState<Note[]>(GUITAR_TUNING);
  const [editingString, setEditingString] = useState<number | null>(null);

  const startFret = fretRange.start;
  // 注意这里历史原因，有点坑，start 3 end 4 将会只有 1 行，且展示索引是 + 1的，要 start - 1，才会展示 3 - 4 品
  const fretCount = fretRange.end - fretRange.start;

  // 处理音符选择
  const toggleNote = (stringIndex: number, fret: number) => {
    const existingNoteIndex = selectedNotes.findIndex(
      (note) => note.string === stringIndex && note.fret === fret
    );
    let updatedNotes;

    // 播放点击的音符
    const noteToPlay = getNoteByStringAndFret(stringIndex, fret, customTuning);
    playChord([noteToPlay], 0, "guitar");

    if (existingNoteIndex >= 0) {
      // 如果已选中则移除
      updatedNotes = selectedNotes.filter(
        (_, index) => index !== existingNoteIndex
      );
    } else {
      // 添加新音符，替换同一弦上的现有音符
      const filteredNotes = selectedNotes.filter(
        (note) => note.string !== stringIndex
      );
      updatedNotes = [...filteredNotes, { string: stringIndex, fret }];
    }

    // 重置用户选择的根音
    setUserSelectedRoot(null);

    // 通知父组件数据变化 - 吉他模式只保存guitarData，不设置notes
    onDataChange({
      guitarData: updatedNotes,
      userSelectedRoot: null,
    });
  };

  // 处理根音选择
  const handleRootSelection = (stringIndex: number) => {
    const newRoot = userSelectedRoot === stringIndex ? null : stringIndex;
    setUserSelectedRoot(newRoot);
  };

  // 播放单个弦
  const playString = (stringIndex: number) => {
    const selectedNote = selectedNotes.find(
      (note) => note.string === stringIndex
    );
    if (selectedNote) {
      const noteToPlay = getNoteByStringAndFret(
        stringIndex,
        selectedNote.fret,
        customTuning
      );
      playChord([noteToPlay], 0, "guitar");
    }
  };

  // 显示音名（不显示八度）
  const displayNoteName = (note: Note) => note.name;

  // 获取弦的度数
  const getStringDegree = (stringIndex: number) => {
    if (selectedNotes.length === 0) return "";

    const rootStringIndex =
      userSelectedRoot !== null
        ? userSelectedRoot
        : getLowestNoteIndex(selectedNotes);
    if (rootStringIndex === null) return "";

    const selectedNote = selectedNotes.find(
      (note) => note.string === stringIndex
    );
    if (!selectedNote) return "";

    const rootNote = getNoteByStringAndFret(
      rootStringIndex,
      selectedNotes.find((n) => n.string === rootStringIndex)!.fret + startFret
    );

    const currentNote = getNoteByStringAndFret(
      stringIndex,
      selectedNote.fret + startFret
    );

    return getScaleDegree(currentNote, rootNote);
  };

  const visibleFrets = Array.from(
    { length: fretCount },
    (_, fretIndex) => fretIndex + startFret + 1
  );
  const showShiftButtons = showFretBtn && fretCount < 12;

  return (
    <div className="editor flex w-full flex-col items-center justify-center">
      <div className="fret-panel w-full rounded-2xl bg-[#f2f1ed] px-2 py-3 md:px-3">
        {showShiftButtons && (
          <div className="mb-2 flex justify-end gap-2 do-not-screenshot">
            <Button
              size="small"
              icon={<LeftOutlined />}
              onClick={onUpFret}
              aria-label="上一品"
            />
            <Button
              size="small"
              icon={<RightOutlined />}
              onClick={onDownFret}
              aria-label="下一品"
            />
          </div>
        )}
        <div className="flex text-xs text-[#6f6d66]">
          <div className="w-8 shrink-0" />
          <div className="w-1.5 shrink-0" />
          <div className="flex min-w-0 flex-1">
            {visibleFrets.map((fret) => (
              <div key={fret} className="min-w-0 flex-1 text-center">
                {fret}
              </div>
            ))}
          </div>
          {showInterval && <div className="w-8 shrink-0" />}
        </div>
        <div className="relative flex rounded-2xl border border-solid border-[#e6e5e0] bg-[#f7f7f4] py-2 pr-0.5">
          <div className="flex w-8 shrink-0 flex-col">
            {customTuning.map((string, stringIndex) => {
              const openSelected = selectedNotes.some(
                (note) => note.string === stringIndex && note.fret === 0
              );
              return (
                <div
                  key={stringIndex}
                  className="relative h-10 md:h-9"
                  onClick={() =>
                    isMobile() ? undefined : toggleNote(stringIndex, 0)
                  }
                  onTouchEnd={() => toggleNote(stringIndex, 0)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setEditingString(stringIndex);
                  }}
                >
                  <div className="absolute inset-0 flex items-center justify-center">
                    {editingString === stringIndex ? (
                      <input
                        className="h-7 w-7 rounded-md border border-[#e6e5e0] bg-[#f7f7f4] text-center text-sm text-[#26251e]"
                        value={customTuning[stringIndex].name}
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const newTuning = [...customTuning];
                          newTuning[stringIndex] = {
                            ...newTuning[stringIndex],
                            name: e.target.value.toUpperCase().substring(0, 2),
                          };
                          setCustomTuning(newTuning);
                        }}
                        onBlur={() => setEditingString(null)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            setEditingString(null);
                          }
                        }}
                      />
                    ) : openSelected ? (
                      <div className="z-10 flex h-6 w-6 items-center justify-center rounded-full bg-[#26251e] text-xs text-[#f7f7f4]">
                        {showNoteName
                          ? displayNoteName(
                              getNoteByStringAndFret(
                                stringIndex,
                                0,
                                customTuning
                              )
                            )
                          : ""}
                      </div>
                    ) : (
                      <div className="text-xs font-bold text-[#26251e]">
                        {displayNoteName(
                          getNoteByStringAndFret(stringIndex, 0, customTuning)
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="w-1.5 shrink-0 bg-[#26251e]" />
          <div className="relative flex min-w-0 flex-1">
            {visibleFrets.map((actualFret) => (
              <div key={actualFret} className="flex min-w-0 flex-1 flex-col">
                {customTuning.map((_note, stringIndex) => {
                  const isSelected = selectedNotes.some(
                    (note) =>
                      note.string === stringIndex && note.fret === actualFret
                  );
                  return (
                    <div
                      key={stringIndex}
                      className="relative h-10 md:h-9"
                      onClick={() =>
                        isMobile()
                          ? undefined
                          : toggleNote(stringIndex, actualFret)
                      }
                      onTouchEnd={() => toggleNote(stringIndex, actualFret)}
                    >
                      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[#8a8880]" />
                      {isSelected ? (
                        <div className="absolute left-1/2 top-1/2 z-10 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#26251e] text-xs text-[#f7f7f4]">
                          {showNoteName
                            ? displayNoteName(
                                getNoteByStringAndFret(
                                  stringIndex,
                                  actualFret,
                                  customTuning
                                )
                              )
                            : ""}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
            <div className="pointer-events-none absolute inset-0 flex">
              {visibleFrets.map((actualFret) => (
                <div
                  key={actualFret}
                  className="relative flex min-w-0 flex-1 items-center justify-center"
                >
                  {[3, 5, 7, 9].includes(actualFret) && (
                    <div className="h-2.5 w-2.5 rounded-full bg-[#8a8880]" />
                  )}
                  {actualFret === 12 && (
                    <div className="flex flex-col gap-6">
                      <div className="h-2.5 w-2.5 rounded-full bg-[#8a8880]" />
                      <div className="h-2.5 w-2.5 rounded-full bg-[#8a8880]" />
                    </div>
                  )}
                  <div className="absolute inset-y-0 right-0 w-[2px] bg-[#26251e]" />
                </div>
              ))}
            </div>
          </div>
          {showInterval && (
            <div className="flex w-8 shrink-0 flex-col">
              {customTuning.map((_, stringIndex) => (
                <div
                  key={stringIndex}
                  className="flex h-10 items-center justify-center text-xs text-[#6f6d66] md:h-9"
                >
                  {getStringDegree(stringIndex)}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 度数显示区域 - 底部 */}
      {showInterval && (
        <div className="mt-4 flex w-full flex-wrap gap-2 do-not-screenshot">
          {customTuning
            .map((_, stringIndex) => {
              const degree = getStringDegree(stringIndex);
              const currNote = selectedNotes.find(
                (note) => note.string === stringIndex
              ) ?? {
                string: stringIndex,
                fret: 0,
              };
              const note = getNoteByStringAndFret(
                stringIndex,
                currNote.fret,
                customTuning
              );

              return (
                <GuitarNoteButton
                  key={stringIndex}
                  stringIndex={stringIndex}
                  isRoot={degree === "R"}
                  text={`${note.name + note.octave}(${getStringDegree(
                    stringIndex
                  )})`}
                  onRootSelection={handleRootSelection}
                  onPlay={playString}
                />
              );
            })
            .filter((_, i) => selectedNotes.find((note) => note.string === i))}
        </div>
      )}
    </div>
  );
}

export function displayFretRange(frets: number[], mobile: boolean) {
  const fretted = frets.filter((fret) => fret > 0);
  const highest = fretted.length ? Math.max(...fretted) : 0;
  if (!mobile) {
    if (highest <= 12) return { start: 0, end: 12 };
    return { start: highest - 12, end: highest };
  }
  const span = 3;
  if (!fretted.length) return { start: 0, end: span };
  const min = Math.min(...fretted);
  const max = Math.max(...fretted);
  let firstVisible = min;
  if (max - min + 1 > span) firstVisible = max - span + 1;
  const start = Math.max(0, firstVisible - 1);
  return { start, end: start + span };
}

// 导出getNoteByStringAndFret函数供其他组件使用
export { getNoteByStringAndFret };
