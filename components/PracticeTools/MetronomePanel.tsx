import { MAX_BPM, MIN_BPM } from "@/hooks/useMetronome";
import { useSharedGuitarSession } from "@/hooks/GuitarSessionContext";

export function MetronomePanel() {
  const { metro } = useSharedGuitarSession();
  const beat = metro.playing ? metro.beat : -1;

  return (
    <section className="flex flex-col items-center">
      <h2 className="page-title mb-5 text-xl md:mb-6 md:text-2xl">节拍器</h2>
      <div className="mb-5 flex justify-center gap-2.5" aria-hidden>
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={`h-2.5 w-2.5 rounded-full ${
              beat === index ? "bg-[#f54e00]" : "bg-[#e6e5e0]"
            }`}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={metro.tap}
        className={`flex h-56 w-56 items-center justify-center rounded-full border border-solid bg-[#f7f7f4] text-[#26251e] md:h-72 md:w-72 ${
          metro.playing ? "border-[#26251e]" : "border-[#e6e5e0]"
        }`}
        aria-label="点按测速"
      >
        <span className="flex flex-col items-center">
          <span className="font-mono text-7xl leading-none md:text-8xl">
            {metro.bpm}
          </span>
          <span className="mt-2 text-sm tracking-wide text-[#8a8880]">Tap</span>
        </span>
      </button>
      <label className="mt-6 block w-full max-w-xs text-xs text-[#8a8880]">
        速度
        <input
          type="range"
          min={MIN_BPM}
          max={MAX_BPM}
          value={metro.bpm}
          className="practice-range mt-1 w-full"
          onChange={(event) => metro.setBpm(Number(event.target.value))}
        />
      </label>
      <label className="mt-3 block w-full max-w-xs text-xs text-[#8a8880]">
        音量
        <input
          type="range"
          min={0}
          max={100}
          value={metro.volume}
          className="practice-range mt-1 w-full"
          onChange={(event) => metro.setVolume(Number(event.target.value))}
        />
      </label>
      <button
        type="button"
        onClick={metro.toggle}
        className="mt-5 h-12 min-w-36 rounded-full bg-[#26251e] px-10 text-base text-[#f7f7f4]"
        aria-pressed={metro.playing}
      >
        {metro.playing ? "停止" : "开始"}
      </button>
    </section>
  );
}
