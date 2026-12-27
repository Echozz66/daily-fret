import Head from "next/head";
import { useEffect, useState } from "react";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { GetStaticProps } from "next";
import { Melody } from "@/components/Practice/Melody";
import { Harmony } from "@/components/Practice/Harmony";
import { Interval } from "@/components/Practice/Interval";
import { StaffNote } from "@/components/Practice/StaffNote";
import { ChordProgression } from "@/components/Practice/ChordProgression";
import { RhythmDrillStage } from "@/components/GuitarDrills/RhythmDrillStage";
import { MobileBottomBar } from "@/components/MobileBottomBar";

type PracticeTab =
  | "harmony"
  | "chord-progression"
  | "interval"
  | "melody"
  | "staff-note"
  | "rhythm";

const TABS: readonly { key: PracticeTab; label: string }[] = [
  { key: "harmony", label: "和弦" },
  { key: "chord-progression", label: "进行" },
  { key: "interval", label: "音程" },
  { key: "melody", label: "旋律" },
  { key: "staff-note", label: "识谱" },
  { key: "rhythm", label: "节奏" },
];

export default function PracticePage() {
  const [activeKey, setActiveKey] = useState<PracticeTab>("harmony");

  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash.slice(1) as PracticeTab;
      if (TABS.some((item) => item.key === hash)) {
        setActiveKey(hash);
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const handleTab = (key: PracticeTab) => {
    window.location.hash = key;
    setActiveKey(key);
  };

  return (
    <div className="min-h-[calc(100dvh-var(--app-header-offset))] bg-white px-4 pb-28 pt-5 text-[#1a1a1a] md:px-8 md:pb-16 md:pt-8">
      <Head>
        <title>{activeKey === "rhythm" ? "节奏练习" : "视唱练耳"}</title>
      </Head>

      <div className="mb-6 flex justify-center">
        <div
          className="inline-flex max-w-full overflow-x-auto rounded-full bg-[#f7f7f7] p-0.5"
          role="tablist"
          aria-label="视唱练耳与节奏"
        >
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeKey === tab.key}
              onClick={() => handleTab(tab.key)}
              className={`h-9 shrink-0 rounded-full border-0 px-3.5 text-xs transition-colors md:px-4 md:text-sm ${
                activeKey === tab.key
                  ? "bg-[#1a1a1a] text-white"
                  : "bg-transparent text-[#737373]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeKey === "harmony" && <Harmony />}
      {activeKey === "chord-progression" && <ChordProgression />}
      {activeKey === "interval" && <Interval />}
      {activeKey === "melody" && <Melody />}
      {activeKey === "staff-note" && <StaffNote />}
      {activeKey === "rhythm" && <RhythmDrillStage />}

      <MobileBottomBar />
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["practice", "common"])),
  },
});
