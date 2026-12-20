import Head from "next/head";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { MAX_BPM, MIN_BPM, useMetronome } from "@/hooks/useMetronome";

export default function MetronomePage() {
  const metro = useMetronome(80);
  const beat = metro.playing ? metro.tick % 4 : -1;

  return (
    <div className="mx-auto max-w-md px-4 pb-6 pt-5 md:max-w-3xl md:px-6">
      <Head>
        <title>节拍器</title>
      </Head>
      <div className="rounded border border-[#e6e5e0] bg-[#f2f1ed] p-5 md:p-8">
        <div className="practice-staff rounded px-2 py-3">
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
              className={`flex h-36 w-36 items-center justify-center rounded border bg-[#f7f7f4] text-[#26251e] md:h-44 md:w-44 ${
                metro.playing ? "border-[#26251e]" : "border-[#e6e5e0]"
              }`}
              aria-label={metro.playing ? "停止节拍" : "开始节拍"}
              aria-pressed={metro.playing}
            >
              <span className="font-mono text-6xl leading-none">
                {metro.bpm}
              </span>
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
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common"])),
  },
});
