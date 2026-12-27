import Head from "next/head";
import { useEffect, useState } from "react";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { GetStaticProps } from "next";
import { useRouter } from "next/router";
import { Fretboard } from "@/components/Practice/FretboardInterval";
import { NoteIdentification } from "@/components/Practice/NoteIdentification";
import { SpiderDrill } from "@/components/GuitarDrills/SpiderDrill";
import { MobileBottomBar } from "@/components/MobileBottomBar";

type DrillTab = "spider" | "interval" | "identification";

const TABS: readonly { key: DrillTab; label: string }[] = [
  { key: "spider", label: "爬格子" },
  { key: "interval", label: "音程" },
  { key: "identification", label: "音符" },
];

export default function GuitarPracticePage() {
  const router = useRouter();
  const [activeKey, setActiveKey] = useState<DrillTab>("spider");

  useEffect(() => {
    const mod = router.query.mod;
    if (mod === "interval" || mod === "identification" || mod === "spider") {
      setActiveKey(mod);
    }
  }, [router.query.mod]);

  const handleTabChange = (next: DrillTab) => {
    setActiveKey(next);
    void router.replace(
      next === "spider" ? "/guitar-practice" : `/guitar-practice?mod=${next}`,
      undefined,
      { shallow: true }
    );
  };

  return (
    <div className="min-h-[calc(100dvh-var(--app-header-offset))] bg-white px-4 pb-28 pt-5 text-[#1a1a1a] md:px-8 md:pb-16 md:pt-8">
      <Head>
        <title>吉他指板</title>
      </Head>

      <div className="mb-6 flex justify-center">
        <div
          className="inline-flex rounded-full bg-[#f7f7f7] p-0.5"
          role="tablist"
          aria-label="指板练习"
        >
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeKey === tab.key}
              onClick={() => handleTabChange(tab.key)}
              className={`h-9 rounded-full border-0 px-5 text-sm transition-colors ${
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

      {activeKey === "spider" && <SpiderDrill />}
      {activeKey === "interval" && <Fretboard />}
      {activeKey === "identification" && <NoteIdentification />}

      <MobileBottomBar />
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["practice", "common"])),
  },
});
