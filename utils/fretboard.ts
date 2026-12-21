import { getNoteByStringAndFret } from "@/utils/calc";
import { samePitch } from "@/utils/pitch";

export const FRET_MIN = 0;
export const FRET_MAX = 12;
export const STRING_COUNT = 6;
export const STRING_LABELS = ["6", "5", "4", "3", "2", "1"] as const;

export type FretPosition = { string: number; fret: number };

export function noteAt(stringIndex: number, fret: number): string {
  return getNoteByStringAndFret(stringIndex, fret).name;
}

export function isOnNeck(stringIndex: number, fret: number): boolean {
  return (
    Number.isInteger(stringIndex) &&
    Number.isInteger(fret) &&
    stringIndex >= 0 &&
    stringIndex < STRING_COUNT &&
    fret >= FRET_MIN &&
    fret <= FRET_MAX
  );
}

export function positionsForNote(name: string): FretPosition[] {
  const found: FretPosition[] = [];
  for (let stringIndex = 0; stringIndex < STRING_COUNT; stringIndex++) {
    for (let fret = FRET_MIN; fret <= FRET_MAX; fret++) {
      if (samePitch(noteAt(stringIndex, fret), name)) {
        found.push({ string: stringIndex, fret });
      }
    }
  }
  return found;
}

export function isCMajorNote(name: string): boolean {
  return ["C", "D", "E", "F", "G", "A", "B"].some((note) =>
    samePitch(note, name)
  );
}

export function randomPosition(): FretPosition {
  return {
    string: Math.floor(Math.random() * STRING_COUNT),
    fret: FRET_MIN + Math.floor(Math.random() * (FRET_MAX - FRET_MIN + 1)),
  };
}

export function randomPitch(): string {
  const names = [
    "C",
    "Db",
    "D",
    "Eb",
    "E",
    "F",
    "Gb",
    "G",
    "Ab",
    "A",
    "Bb",
    "B",
  ];
  return names[Math.floor(Math.random() * names.length)];
}

export function randomFindQuestion(): { pitch: string; string: number } {
  const pitch = randomPitch();
  const positions = positionsForNote(pitch);
  const picked = positions[Math.floor(Math.random() * positions.length)];
  return { pitch, string: picked.string };
}
