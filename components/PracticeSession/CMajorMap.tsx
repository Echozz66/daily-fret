import { isCMajorNote, noteAt, STRING_LABELS } from "@/utils/fretboard";
import { pitchLabel } from "@/utils/pitch";

function NeckSlice({ from, to }: { from: number; to: number }) {
  const frets = Array.from({ length: to - from + 1 }, (_, index) => from + index);
  return (
    <div
      className="grid gap-1"
      style={{
        gridTemplateColumns: `28px repeat(${frets.length}, minmax(0, 1fr))`,
      }}
    >
      <div />
      {frets.map((fret) => (
        <div key={`fret-${fret}`} className="text-center text-xs text-[#8a8880]">
          {fret}
        </div>
      ))}
      {STRING_LABELS.map((label, stringIndex) => (
        <div key={label} className="contents">
          <div className="flex items-center text-xs text-[#8a8880]">{label}</div>
          {frets.map((fret) => {
            const name = noteAt(stringIndex, fret);
            const inScale = isCMajorNote(name);
            return (
              <div
                key={`${stringIndex}-${fret}`}
                className={`flex h-10 items-center justify-center rounded-md text-xs ${
                  inScale
                    ? "bg-[#26251e] text-[#f7f7f4]"
                    : "bg-[#f2f1ed] text-[#b0aea6]"
                }`}
              >
                {inScale ? pitchLabel(name) : ""}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function CMajorMap() {
  return (
    <div className="space-y-4">
      <NeckSlice from={0} to={6} />
      <NeckSlice from={7} to={12} />
    </div>
  );
}
