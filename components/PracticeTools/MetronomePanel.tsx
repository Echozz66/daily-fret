import { useEffect } from "react";
import {
  MAX_BPM,
  MIN_BPM,
  TIME_SIGNATURES,
  useMetronome,
} from "@/hooks/useMetronome";

export function MetronomePanel({ hideTitle = false }: { hideTitle?: boolean }) {
  const metro = useMetronome(80);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        tag === "BUTTON" ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      metro.toggle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [metro]);

  return (
    <section className="flex flex-col items-center">
      {!hideTitle && (
        <h2 className="page-title mb-5 text-xl md:mb-6 md:text-2xl">节拍器</h2>
      )}

      <div className="mb-5 inline-flex rounded-full bg-[#f7f7f7] p-0.5">
        {TIME_SIGNATURES.map((sig) => (
          <button
            key={sig}
            type="button"
            onClick={() => metro.setTimeSignature(sig)}
            aria-pressed={metro.timeSignature === sig}
            className={`h-8 rounded-full border-0 px-3 font-mono text-xs transition-colors ${
              metro.timeSignature === sig
                ? "bg-[#1a1a1a] text-white"
                : "bg-transparent text-[#737373]"
            }`}
          >
            {sig}
          </button>
        ))}
      </div>

      <div
        className="mb-5 flex h-4 items-center justify-center gap-2.5"
        aria-hidden
      >
        {Array.from({ length: metro.beatCount }).map((_, index) => {
          const active = metro.playing && metro.beatIndex === index;
          const isAccent = index === 0;
          return (
            <span
              key={index}
              className={`rounded-full transition-transform duration-75 ${
                isAccent ? "h-3 w-3" : "h-2.5 w-2.5"
              } ${
                active
                  ? "scale-125 bg-[#1a1a1a]"
                  : isAccent
                    ? "bg-[#d0d0d0]"
                    : "bg-[#e5e5e5]"
              }`}
            />
          );
        })}
      </div>

      <button
        type="button"
        onClick={metro.tap}
        className={`flex h-56 w-56 items-center justify-center rounded-full border border-solid bg-[#f7f7f7] text-[#1a1a1a] md:h-64 md:w-64 ${
          metro.playing ? "border-[#1a1a1a]" : "border-[#e5e5e5]"
        }`}
        aria-label="点按测速"
      >
        <span className="flex flex-col items-center">
          <span className="font-mono text-7xl leading-none tabular-nums md:text-8xl">
            {metro.bpm}
          </span>
          <span className="mt-2 text-sm tracking-wide text-[#737373]">
            点按
          </span>
        </span>
      </button>

      <div className="mt-6 flex w-full max-w-xs items-center gap-2.5">
        <button
          type="button"
          onClick={() => metro.setBpm(metro.bpm - 1)}
          aria-label="减慢"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-solid border-[#e5e5e5] bg-white text-lg text-[#1a1a1a]"
        >
          −
        </button>
        <input
          type="range"
          min={MIN_BPM}
          max={MAX_BPM}
          value={metro.bpm}
          className="practice-range"
          aria-label="速度"
          onChange={(event) => metro.setBpm(Number(event.target.value))}
        />
        <button
          type="button"
          onClick={() => metro.setBpm(metro.bpm + 1)}
          aria-label="加快"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-solid border-[#e5e5e5] bg-white text-lg text-[#1a1a1a]"
        >
          +
        </button>
      </div>

      <button
        type="button"
        onClick={metro.toggle}
        className="mt-5 h-12 min-w-36 rounded-full border-0 bg-[#1a1a1a] px-10 text-base text-white"
        aria-pressed={metro.playing}
      >
        {metro.playing ? "停止" : "开始"}
      </button>
    </section>
  );
}
