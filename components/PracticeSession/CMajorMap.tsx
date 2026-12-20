import { isCMajorNote, noteAt, STRING_LABELS } from "@/utils/fretboard";
import { pitchLabel } from "@/utils/pitch";

const FRETS = Array.from({ length: 13 }, (_, fret) => fret);

export function CMajorMap() {
  return (
    <div className="w-full max-w-full overflow-x-auto">
      <div
        className="grid w-max min-w-full gap-px"
        style={{ gridTemplateColumns: "28px repeat(13, minmax(22px, 1fr))" }}
      >
        <div />
        {FRETS.map((fret) => (
          <div
            key={`fret-${fret}`}
            className="py-1 text-center text-[10px] text-[#8a8880]"
          >
            {fret}
          </div>
        ))}
        {STRING_LABELS.map((label, stringIndex) => (
          <div key={label} className="contents">
            <div className="flex items-center text-[11px] text-[#8a8880]">
              {label}弦
            </div>
            {FRETS.map((fret) => {
              const name = noteAt(stringIndex, fret);
              const inScale = isCMajorNote(name);
              return (
                <div
                  key={`${stringIndex}-${fret}`}
                  className={`flex h-11 items-center justify-center rounded-sm text-[10px] ${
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
    </div>
  );
}
