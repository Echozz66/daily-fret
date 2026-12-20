import { Button, Slider } from "antd";
import Head from "next/head";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { MAX_BPM, MIN_BPM, useMetronome } from "@/hooks/useMetronome";

export default function MetronomePage() {
  const metro = useMetronome(80);

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <Head>
        <title>节拍器</title>
      </Head>
      <h1 className="mb-8 text-center text-3xl font-bold">节拍器</h1>
      <div className="mb-8 flex justify-center">
        <div
          key={metro.tick}
          className={`flex h-28 w-28 items-center justify-center rounded-full border-2 ${
            metro.playing ? "border-stone-900" : "border-stone-300"
          }`}
        >
          <div className="text-center">
            <div className="font-mono text-4xl">{metro.bpm}</div>
            <div className="text-xs text-gray-500">BPM</div>
          </div>
        </div>
      </div>
      <div className="mb-4 flex items-center justify-center gap-3">
        <Button onClick={() => metro.setBpm(metro.bpm - 1)}>-</Button>
        <span className="w-16 text-center font-mono">{metro.bpm}</span>
        <Button onClick={() => metro.setBpm(metro.bpm + 1)}>+</Button>
      </div>
      <Slider
        min={MIN_BPM}
        max={MAX_BPM}
        value={metro.bpm}
        onChange={metro.setBpm}
      />
      <div className="mt-6">
        <p className="mb-2 text-sm text-gray-500">音量</p>
        <Slider
          min={0}
          max={100}
          value={metro.volume}
          onChange={metro.setVolume}
        />
      </div>
      <Button
        className="mt-8"
        type="primary"
        size="large"
        block
        onClick={metro.toggle}
      >
        {metro.playing ? "停" : "开始"}
      </Button>
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common"])),
  },
});
