import { getNoteNumber } from "@/utils/calc";

export const PITCH_BUTTONS = [
  { value: "C", label: "C" },
  { value: "Db", label: "C#/Db" },
  { value: "D", label: "D" },
  { value: "Eb", label: "D#/Eb" },
  { value: "E", label: "E" },
  { value: "F", label: "F" },
  { value: "Gb", label: "F#/Gb" },
  { value: "G", label: "G" },
  { value: "Ab", label: "G#/Ab" },
  { value: "A", label: "A" },
  { value: "Bb", label: "A#/Bb" },
  { value: "B", label: "B" },
] as const;

export function pitchClass(name: string): number | null {
  const value = getNoteNumber(name);
  return Number.isFinite(value) ? value : null;
}

export function samePitch(a: string, b: string): boolean {
  const left = pitchClass(a);
  const right = pitchClass(b);
  return left !== null && right !== null && left === right;
}

export function pitchLabel(name: string): string {
  return (
    PITCH_BUTTONS.find((item) => samePitch(item.value, name))?.label ?? name
  );
}
