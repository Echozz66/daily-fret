import { useState } from "react";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { soundPresets } from "@/utils/soundPresets";

type ReferenceTimbre = "guitar" | "piano";

export const Preset = () => {
  const { audioPreset } = useSnapshot(appStore);
  const [playing, setPlaying] = useState(false);

  const selected: ReferenceTimbre =
    audioPreset.guitar === "piano" ? "piano" : "guitar";

  const handleChange = async (value: ReferenceTimbre) => {
    appStore.audioPreset = { guitar: value, piano: value };
    if (value === "guitar") {
      await appStore.resourceManager.initialize().catch(() => undefined);
      await appStore.resourceManager
        .loadResources(["guitar"])
        .catch(() => undefined);
    }
  };

  const handleTest = async () => {
    setPlaying(true);
    try {
      if (selected === "guitar") {
        await appStore.resourceManager.initialize().catch(() => undefined);
        await appStore.resourceManager
          .loadResources(["guitar"])
          .catch(() => undefined);
      }
      const { MoaTone } = await import("@/utils/MoaTone");
      const synth = new MoaTone.Synth({
        preset: selected as keyof typeof soundPresets,
      });
      synth.toDestination();
      synth.triggerAttackReleaseArpeggio(["E3", "B3", "E4"], 0.14, 0.9);
    } finally {
      setTimeout(() => setPlaying(false), 500);
    }
  };

  return (
    <section className="flex items-center justify-between gap-3 border-0 border-b border-solid border-b-[#ececec] py-5">
      <span className="text-sm text-[#1a1a1a]">参考音色</span>
      <div className="flex items-center gap-2">
        <div className="inline-flex rounded-full bg-[#f7f7f7] p-0.5">
          {(
            [
              ["guitar", "吉他"],
              ["piano", "钢琴"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => void handleChange(value)}
              aria-pressed={selected === value}
              className={`h-8 rounded-full border-0 px-3.5 text-xs transition-colors ${
                selected === value
                  ? "bg-[#1a1a1a] text-white"
                  : "bg-transparent text-[#737373]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void handleTest()}
          aria-label="试听"
          className={`flex h-9 w-9 items-center justify-center rounded-full border border-solid bg-white text-[#1a1a1a] transition-colors ${
            playing ? "border-[#1a1a1a] bg-[#f7f7f7]" : "border-[#e5e5e5]"
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden
          >
            <path d="M8 6.5L18 12L8 17.5V6.5Z" />
          </svg>
        </button>
      </div>
    </section>
  );
};
