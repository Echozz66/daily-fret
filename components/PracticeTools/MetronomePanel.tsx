import { MAX_BPM, MIN_BPM, useMetronome } from "@/hooks/useMetronome";

export function MetronomePanel({ hideTitle = false }: { hideTitle?: boolean }) {
  const metro = useMetronome(80);
  const beat = metro.playing ? metro.tick % 4 : -1;

  return (
    <section className="flex flex-col items-center">
      {!hideTitle && (
        <h2 className="page-title mb-5 text-xl md:mb-6 md:text-2xl">节拍器</h2>
      )}
      <div className="mb-5 flex justify-center gap-2.5" aria-hidden>
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={`h-2.5 w-2.5 rounded-full ${
              beat === index ? "bg-[#1a1a1a]" : "bg-[#e5e5e5]"
            }`}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={metro.tap}
        className={`flex h-56 w-56 items-center justify-center rounded-full border border-solid bg-[#f7f7f7] text-[#1a1a1a] md:h-72 md:w-72 ${
          metro.playing ? "border-[#1a1a1a]" : "border-[#e5e5e5]"
        }`}
        aria-label="点按测速"
      >
        <span className="flex flex-col items-center">
          <span className="font-mono text-7xl leading-none md:text-8xl">
            {metro.bpm}
          </span>
          <span className="mt-2 text-sm tracking-wide text-[#737373]">Tap</span>
        </span>
      </button>
      <input
        type="range"
        min={MIN_BPM}
        max={MAX_BPM}
        value={metro.bpm}
        className="practice-range mt-6 w-full max-w-xs"
        aria-label="速度"
        onChange={(event) => metro.setBpm(Number(event.target.value))}
      />
      <button
        type="button"
        onClick={metro.toggle}
        className="mt-5 h-12 min-w-36 rounded-full bg-[#1a1a1a] px-10 text-base text-[#f7f7f7]"
        aria-pressed={metro.playing}
      >
        {metro.playing ? "停止" : "开始"}
      </button>
    </section>
  );
}
