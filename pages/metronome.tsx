import { Button, Slider } from "antd";
import Head from "next/head";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { MAX_BPM, MIN_BPM, useMetronome } from "@/hooks/useMetronome";

const PRESETS = [60, 80, 100, 120];

export default function MetronomePage() {
  const metro = useMetronome(80);
  const beat = metro.playing ? metro.tick % 4 : -1;

  return (
    <div className="mx-auto max-w-md px-4 pb-6 pt-5 md:max-w-3xl md:px-6">
      <Head>
        <title>节拍器</title>
      </Head>
      <div className="md:grid md:grid-cols-[1fr_240px] md:items-center md:gap-10">
        <div>
          <div className="mb-5 flex justify-center gap-2" aria-hidden>
            {[0, 1, 2, 3].map((index) => (
              <span
                key={index}
                className={`h-3 w-3 rounded-full ${
                  beat === index ? "bg-stone-900" : "bg-stone-200"
                }`}
              />
            ))}
          </div>
          <div className="mb-6 flex justify-center">
            <button
              type="button"
              onClick={metro.toggle}
              className={`flex h-40 w-40 items-center justify-center rounded-full border-2 md:h-48 md:w-48 ${
                metro.playing
                  ? "border-stone-900 bg-stone-900 text-white"
                  : "border-stone-300"
              }`}
              aria-label={metro.playing ? "停" : "开始"}
            >
              <span className="text-center">
                <span className="block font-mono text-6xl leading-none">
                  {metro.bpm}
                </span>
                <span className="mt-2 block text-sm opacity-70">
                  {metro.playing ? "停" : "开始"}
                </span>
              </span>
            </button>
          </div>
          <div className="mb-4 flex items-center justify-center gap-4">
            <Button
              className="h-12 w-12 text-lg"
              onClick={() => metro.setBpm(metro.bpm - 1)}
            >
              -
            </Button>
            <Button
              className="h-12 w-12 text-lg"
              onClick={() => metro.setBpm(metro.bpm + 1)}
            >
              +
            </Button>
          </div>
          <Slider
            min={MIN_BPM}
            max={MAX_BPM}
            value={metro.bpm}
            onChange={metro.setBpm}
          />
        </div>
        <div className="mt-6 md:mt-0">
          <div className="mb-5 grid grid-cols-4 gap-2 md:grid-cols-2">
            {PRESETS.map((bpm) => (
              <button
                key={bpm}
                type="button"
                onClick={() => metro.setBpm(bpm)}
                className={`h-11 rounded-xl border text-sm ${
                  metro.bpm === bpm
                    ? "border-stone-900 bg-stone-900 text-white"
                    : "border-stone-200"
                }`}
              >
                {bpm}
              </button>
            ))}
          </div>
          <Slider
            min={0}
            max={100}
            value={metro.volume}
            onChange={metro.setVolume}
          />
        </div>
      </div>
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common"])),
  },
});
