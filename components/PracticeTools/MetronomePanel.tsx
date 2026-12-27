import { useEffect, useState } from "react";
import { BeatsPerBar, MAX_BPM, MIN_BPM } from "@/hooks/useMetronome";
import { useGlobalMetronome } from "@/components/MetronomeContext";

const BEAT_OPTIONS: { value: BeatsPerBar; label: string }[] = [
  { value: 2, label: "2/4" },
  { value: 3, label: "3/4" },
  { value: 4, label: "4/4" },
  { value: 6, label: "6/8" },
];

export function MetronomePanel({
  hideTitle = false,
  compact = false,
}: {
  hideTitle?: boolean;
  compact?: boolean;
}) {
  const metro = useGlobalMetronome();
  const [draft, setDraft] = useState(String(metro.bpm));
  const activeBeat = metro.playing ? metro.tick % metro.beats : -1;

  useEffect(() => {
    setDraft(String(metro.bpm));
  }, [metro.bpm]);

  const commitDraft = () => {
    const value = Number(draft);
    if (Number.isFinite(value)) metro.setBpm(value);
    else setDraft(String(metro.bpm));
  };

  useEffect(() => {
    if (hideTitle) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      const el = document.activeElement;
      if (
        el instanceof HTMLElement &&
        /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(el.tagName)
      ) {
        return;
      }
      event.preventDefault();
      metro.toggle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hideTitle, metro.toggle]);

  return (
    <section className="w-full">
      {!hideTitle && <h2 className="page-title mb-6 text-2xl">节拍器</h2>}

      <div className={`flex items-center justify-between ${compact ? "py-3" : "py-6"}`}>
        <button
          type="button"
          onClick={() => metro.setBpm(metro.bpm - 1)}
          className={`flex items-center justify-center rounded-[10px] font-light text-[#737373] transition-colors duration-150 hover:bg-[#f7f7f7] hover:text-[#1a1a1a] ${compact ? "h-9 w-9 text-xl" : "h-11 w-11 text-2xl"}`}
          aria-label="减慢"
        >
          −
        </button>
        <div className="metro-bpm-box rounded-[14px] px-3 py-1 transition-colors duration-150 focus-within:bg-[#1a1a1a]">
          <input
            type="number"
            min={MIN_BPM}
            max={MAX_BPM}
            value={draft}
            aria-label="速度"
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commitDraft}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                commitDraft();
                event.currentTarget.blur();
              }
            }}
            className={`metro-bpm-input w-[3ch] bg-transparent text-center font-normal leading-none tabular-nums text-[#1a1a1a] outline-none focus:text-white ${compact ? "text-5xl" : "text-[88px] md:text-[104px]"}`}
          />
        </div>
        <button
          type="button"
          onClick={() => metro.setBpm(metro.bpm + 1)}
          className={`flex items-center justify-center rounded-[10px] font-light text-[#737373] transition-colors duration-150 hover:bg-[#f7f7f7] hover:text-[#1a1a1a] ${compact ? "h-9 w-9 text-xl" : "h-11 w-11 text-2xl"}`}
          aria-label="加快"
        >
          +
        </button>
      </div>

      <div className={`flex items-center gap-2 ${compact ? "mt-4 h-2" : "mt-6 h-3"}`}>
        {Array.from({ length: metro.beats }, (_, index) => (
          <span
            key={index}
            className={`h-full flex-1 rounded-[3px] transition-colors duration-75 ${
              activeBeat === index ? "bg-[#1a1a1a]" : "bg-[#ececec]"
            }`}
          />
        ))}
      </div>

      <div className={`flex flex-col items-center ${compact ? "mt-6 gap-5" : "mt-10 gap-8"}`}>
        <div className={`flex items-center ${compact ? "gap-1" : "gap-2"}`}>
          <span className={`${compact ? "mr-2 text-xs" : "mr-4 text-sm"} text-[#a3a3a3]`}>拍号</span>
          {BEAT_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => metro.setBeats(option.value)}
              className={`rounded-[10px] transition-colors duration-150 ${compact ? "px-2.5 py-1.5 text-[11px]" : "px-5 py-2.5 text-sm"} ${
                metro.beats === option.value
                  ? "bg-[#1a1a1a] text-white"
                  : "text-[#a3a3a3] hover:bg-[#f7f7f7] hover:text-[#1a1a1a]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={metro.toggle}
          aria-label={metro.playing ? "停止" : "开始"}
          aria-pressed={metro.playing}
          className={`flex items-center justify-center rounded-[14px] border border-[#ececec] bg-white text-[#1a1a1a] transition-colors duration-150 hover:border-[#1a1a1a] ${compact ? "h-12 w-12" : "h-16 w-16"}`}
        >
          {metro.playing ? (
            <svg viewBox="0 0 24 24" className={compact ? "h-5 w-5" : "h-7 w-7"} aria-hidden>
              <rect x="5" y="5" width="14" height="14" rx="1.5" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className={compact ? "h-5 w-5" : "h-7 w-7"} aria-hidden>
              <path d="M7 5L19 12L7 19V5Z" fill="currentColor" />
            </svg>
          )}
        </button>
      </div>
    </section>
  );
}
