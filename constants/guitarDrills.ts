export const OPEN_STRING_MIDI = [40, 45, 50, 55, 59, 64] as const; // 6弦 E2 -> 1弦 E4

export type Finger = 1 | 2 | 3 | 4;

export type SpiderPatternId = "1234" | "4321" | "1324" | "1423" | "spider";

export type SpiderPattern = {
  id: SpiderPatternId;
  label: string;
  order: readonly Finger[];
  isSpider?: boolean;
};

export const SPIDER_PATTERNS: readonly SpiderPattern[] = [
  { id: "1234", label: "1234", order: [1, 2, 3, 4] },
  { id: "4321", label: "4321", order: [4, 3, 2, 1] },
  { id: "1324", label: "1324", order: [1, 3, 2, 4] },
  { id: "1423", label: "1423", order: [1, 4, 2, 3] },
  { id: "spider", label: "蜘蛛", order: [1, 3, 2, 4], isSpider: true },
];

export const SPIDER_POSITIONS = [
  { id: "1-4", label: "1-4", startFret: 1 },
  { id: "5-8", label: "5-8", startFret: 5 },
  { id: "9-12", label: "9-12", startFret: 9 },
] as const;

export type FingerPlacement = {
  stringNum: number; // 6 (最粗) .. 1 (最细)
  fret: number;
  finger: Finger;
};

export type SpiderStep = {
  index: number;
  stringNum: number;
  fret: number;
  finger: Finger;
  midi: number;
  stepInString: number; // 0..3
  direction: "up" | "down"; // up: 6->1, down: 1->6
  held: FingerPlacement[];
  nextPreview: FingerPlacement | null;
};

/**
 * 构建 40 音（6→1 弦 + 2→5 弦）物理保留指爬格子闭环序列。
 * 遵循真实吉他发声物理：移动当前手指时，其余手指保留原位；
 * 同弦若有比当前目标品位更高的手指，自动抬起以免闷住当前音。
 */
export function buildSpiderSequence(
  patternId: SpiderPatternId,
  startFret: number
): SpiderStep[] {
  const pattern =
    SPIDER_PATTERNS.find((p) => p.id === patternId) ?? SPIDER_PATTERNS[0];
  const stringRoute: { stringNum: number; direction: "up" | "down" }[] = [
    { stringNum: 6, direction: "up" },
    { stringNum: 5, direction: "up" },
    { stringNum: 4, direction: "up" },
    { stringNum: 3, direction: "up" },
    { stringNum: 2, direction: "up" },
    { stringNum: 1, direction: "up" },
    { stringNum: 2, direction: "down" },
    { stringNum: 3, direction: "down" },
    { stringNum: 4, direction: "down" },
    { stringNum: 5, direction: "down" },
  ];

  const fingerState: Record<Finger, FingerPlacement | null> = {
    1: null,
    2: null,
    3: null,
    4: null,
  };

  const steps: SpiderStep[] = [];
  let idx = 0;

  for (let r = 0; r < stringRoute.length; r++) {
    const { stringNum, direction } = stringRoute[r];
    const nextRoute = stringRoute[(r + 1) % stringRoute.length];

    for (let s = 0; s < pattern.order.length; s++) {
      const finger = pattern.order[s];
      const fret = startFret + (finger - 1);
      const stringIdx = 6 - stringNum; // 0=6弦, 5=1弦
      const midi = OPEN_STRING_MIDI[stringIdx] + fret;

      if (!pattern.isSpider) {
        // 非蜘蛛模式：换弦或下行换指时清掉旧弦残留与同弦阻音高品指
        ([1, 2, 3, 4] as Finger[]).forEach((f) => {
          const cur = fingerState[f];
          if (!cur) return;
          if (cur.stringNum !== stringNum) {
            fingerState[f] = null;
          } else if (cur.fret > fret) {
            fingerState[f] = null;
          }
        });
      } else {
        // 蜘蛛模式：其他手指尽可能保留在上一弦，仅清除同弦阻音更高品指
        ([1, 2, 3, 4] as Finger[]).forEach((f) => {
          const cur = fingerState[f];
          if (cur && cur.stringNum === stringNum && cur.fret > fret) {
            fingerState[f] = null;
          }
        });
      }

      const held: FingerPlacement[] = [];
      ([1, 2, 3, 4] as Finger[]).forEach((f) => {
        if (f === finger) return;
        const cur = fingerState[f];
        if (cur) held.push({ ...cur });
      });

      fingerState[finger] = { stringNum, fret, finger };

      const nextFinger = pattern.order[0];
      const nextPreview: FingerPlacement | null =
        s >= 2
          ? {
              stringNum: nextRoute.stringNum,
              fret: startFret + (nextFinger - 1),
              finger: nextFinger,
            }
          : null;

      steps.push({
        index: idx,
        stringNum,
        fret,
        finger,
        midi,
        stepInString: s,
        direction,
        held,
        nextPreview,
      });
      idx += 1;
    }
  }

  return steps;
}

export type ChordDiagramData = {
  id: string;
  label: string;
  baseFret: number;
  // 下标 0=6弦 E2 .. 5=1弦 E4; null=闷音 ×, 0=空弦 ○, >=1=品位
  frets: readonly (number | null)[];
  fingers: readonly (0 | 1 | 2 | 3 | 4)[];
  barre?: { fret: number; fromString: number; toString: number; finger: 1 };
  bassStringIdx: number; // 分解和弦根音弦 0=6弦, 1=5弦, 2=4弦
};

export const OPEN_CHORDS: readonly ChordDiagramData[] = [
  {
    id: "C",
    label: "C",
    baseFret: 1,
    frets: [null, 3, 2, 0, 1, 0],
    fingers: [0, 3, 2, 0, 1, 0],
    bassStringIdx: 1,
  },
  {
    id: "G",
    label: "G",
    baseFret: 1,
    frets: [3, 2, 0, 0, 0, 3],
    fingers: [2, 1, 0, 0, 0, 3],
    bassStringIdx: 0,
  },
  {
    id: "Am",
    label: "Am",
    baseFret: 1,
    frets: [null, 0, 2, 2, 1, 0],
    fingers: [0, 0, 2, 3, 1, 0],
    bassStringIdx: 1,
  },
  {
    id: "Em",
    label: "Em",
    baseFret: 1,
    frets: [0, 2, 2, 0, 0, 0],
    fingers: [0, 1, 2, 0, 0, 0],
    bassStringIdx: 0,
  },
  {
    id: "D",
    label: "D",
    baseFret: 1,
    frets: [null, null, 0, 2, 3, 2],
    fingers: [0, 0, 0, 1, 3, 2],
    bassStringIdx: 2,
  },
  {
    id: "Dm",
    label: "Dm",
    baseFret: 1,
    frets: [null, null, 0, 2, 3, 1],
    fingers: [0, 0, 0, 2, 3, 1],
    bassStringIdx: 2,
  },
  {
    id: "E",
    label: "E",
    baseFret: 1,
    frets: [0, 2, 2, 1, 0, 0],
    fingers: [0, 2, 3, 1, 0, 0],
    bassStringIdx: 0,
  },
  {
    id: "A",
    label: "A",
    baseFret: 1,
    frets: [null, 0, 2, 2, 2, 0],
    fingers: [0, 0, 1, 2, 3, 0],
    bassStringIdx: 1,
  },
  {
    id: "F",
    label: "F",
    baseFret: 1,
    frets: [1, 3, 3, 2, 1, 1],
    fingers: [1, 3, 4, 2, 1, 1],
    barre: { fret: 1, fromString: 0, toString: 5, finger: 1 },
    bassStringIdx: 0,
  },
  {
    id: "Bm",
    label: "Bm",
    baseFret: 1,
    frets: [null, 2, 4, 4, 3, 2],
    fingers: [0, 1, 3, 4, 2, 1],
    barre: { fret: 2, fromString: 1, toString: 5, finger: 1 },
    bassStringIdx: 1,
  },
];

/** 返回两个和弦之间共同不动的按弦锚点下标集合（0=6弦 .. 5=1弦） */
export function getChordAnchorStrings(
  a: ChordDiagramData,
  b: ChordDiagramData
): number[] {
  const anchors: number[] = [];
  for (let i = 0; i < 6; i++) {
    const fa = a.frets[i];
    const fb = b.frets[i];
    if (fa !== null && fb !== null && fa > 0 && fa === fb) {
      anchors.push(i);
    }
  }
  return anchors;
}

export function chordToMidiNotes(chord: ChordDiagramData): number[] {
  const notes: number[] = [];
  for (let i = 0; i < 6; i++) {
    const fret = chord.frets[i];
    if (fret !== null) {
      notes.push(OPEN_STRING_MIDI[i] + fret);
    }
  }
  return notes;
}

export type RhythmStepKind =
  | "down"
  | "up"
  | "ghost-down"
  | "ghost-up"
  | "mute"
  | "pluck";

export type RhythmStep = {
  kind: RhythmStepKind;
  label: string;
  accent?: boolean;
  // 分解和弦：stringNum 6..1 或 "T"（动态低音根音）
  stringNum?: number | "T";
  rightFinger?: "P" | "i" | "m" | "a";
};

export type RhythmPattern = {
  id: string;
  label: string;
  subdivision: number; // 每拍切分数：1=4分, 2=8分, 4=16分, 3=三连/6/8拍
  isArpeggio?: boolean;
  steps: readonly RhythmStep[];
};

export const RHYTHM_PATTERNS: readonly RhythmPattern[] = [
  {
    id: "quarter",
    label: "4分",
    subdivision: 1,
    steps: [
      { kind: "down", label: "1", accent: true },
      { kind: "down", label: "2" },
      { kind: "down", label: "3" },
      { kind: "down", label: "4" },
    ],
  },
  {
    id: "eighth",
    label: "8分",
    subdivision: 2,
    steps: [
      { kind: "down", label: "1", accent: true },
      { kind: "up", label: "&" },
      { kind: "down", label: "2" },
      { kind: "up", label: "&" },
      { kind: "down", label: "3" },
      { kind: "up", label: "&" },
      { kind: "down", label: "4" },
      { kind: "up", label: "&" },
    ],
  },
  {
    id: "folk",
    label: "↓ ↓↑ ↑↓↑",
    subdivision: 2,
    steps: [
      { kind: "down", label: "1", accent: true },
      { kind: "ghost-up", label: "&" },
      { kind: "down", label: "2" },
      { kind: "up", label: "&" },
      { kind: "ghost-down", label: "3" },
      { kind: "up", label: "&" },
      { kind: "down", label: "4" },
      { kind: "up", label: "&" },
    ],
  },
  {
    id: "mute",
    label: "切音",
    subdivision: 2,
    steps: [
      { kind: "down", label: "1", accent: true },
      { kind: "ghost-up", label: "&" },
      { kind: "mute", label: "2" },
      { kind: "up", label: "&" },
      { kind: "ghost-down", label: "3" },
      { kind: "up", label: "&" },
      { kind: "mute", label: "4" },
      { kind: "up", label: "&" },
    ],
  },
  {
    id: "sixteenth",
    label: "16分",
    subdivision: 4,
    steps: [
      { kind: "down", label: "1", accent: true },
      { kind: "up", label: "e" },
      { kind: "down", label: "&" },
      { kind: "up", label: "a" },
      { kind: "down", label: "2" },
      { kind: "up", label: "e" },
      { kind: "down", label: "&" },
      { kind: "up", label: "a" },
      { kind: "down", label: "3" },
      { kind: "up", label: "e" },
      { kind: "down", label: "&" },
      { kind: "up", label: "a" },
      { kind: "down", label: "4" },
      { kind: "up", label: "e" },
      { kind: "down", label: "&" },
      { kind: "up", label: "a" },
    ],
  },
  {
    id: "arpeggio",
    label: "53231323",
    subdivision: 2,
    isArpeggio: true,
    steps: [
      {
        kind: "pluck",
        label: "1",
        accent: true,
        stringNum: "T",
        rightFinger: "P",
      },
      { kind: "pluck", label: "&", stringNum: 3, rightFinger: "i" },
      { kind: "pluck", label: "2", stringNum: 2, rightFinger: "m" },
      { kind: "pluck", label: "&", stringNum: 3, rightFinger: "i" },
      { kind: "pluck", label: "3", stringNum: 1, rightFinger: "a" },
      { kind: "pluck", label: "&", stringNum: 3, rightFinger: "i" },
      { kind: "pluck", label: "4", stringNum: 2, rightFinger: "m" },
      { kind: "pluck", label: "&", stringNum: 3, rightFinger: "i" },
    ],
  },
  {
    id: "waltz68",
    label: "6/8",
    subdivision: 2,
    steps: [
      { kind: "down", label: "1", accent: true },
      { kind: "up", label: "2" },
      { kind: "down", label: "3" },
      { kind: "down", label: "4", accent: true },
      { kind: "up", label: "5" },
      { kind: "down", label: "6" },
    ],
  },
];
