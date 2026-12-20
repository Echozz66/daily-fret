import { MAX_BPM, MIN_BPM, useMetronome } from "@/hooks/useMetronome";

export function MetronomePanel() {
  const metro = useMetronome(80);
  const beat = metro.playing ? metro.tick % 4 : -1;

  return (
    <div className="rounded-2xl bg-[#f2f1ed] p-5 md:p-6">
      <p className="mb-3 text-sm text-[#8a8880]">节拍器</p>
      <div className="practice-staff rounded-2xl px-2 py-3">
        <div className="mb-5 flex justify-center gap-2" aria-hidden>
          {[0, 1, 2, 3].map((index) => (
            <span
              key={index}
              className={`h-2 w-2 rounded-full ${
                beat === index ? "bg-[#f54e00]" : "bg-[#e6e5e0]"
              }`}
            />
          ))}
        </div>
        <div className="mb-6 flex justify-center">
          <button
            type="button"
            onClick={metro.toggle}
            className={`flex h-36 w-36 items-center justify-center rounded-full border border-solid bg-[#f7f7f4] text-[#26251e] ${
              metro.playing ? "border-[#26251e]" : "border-[#e6e5e0]"
            }`}
            aria-label={metro.playing ? "停止节拍" : "开始节拍"}
            aria-pressed={metro.playing}
          >
            <span className="font-mono text-6xl leading-none">{metro.bpm}</span>
          </button>
        </div>
        <input
          type="range"
          min={MIN_BPM}
          max={MAX_BPM}
          value={metro.bpm}
          className="practice-range"
          aria-label="速度"
          onChange={(event) => metro.setBpm(Number(event.target.value))}
        />
      </div>
    </div>
  );
}
