import { ChordEditor } from "@/components/ChordEditor";
import { ChordDrillStage } from "@/components/GuitarDrills/ChordDrillStage";
import { MobileBottomBar } from "@/components/MobileBottomBar";
import Head from "next/head";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { GetStaticProps } from "next";

export default function ChordEditorPage() {
  return (
    <div className="min-h-[calc(100dvh-var(--app-header-offset))] bg-white text-[#1a1a1a]">
      <Head>
        <title>和弦图</title>
      </Head>
      <ChordDrillStage />
      <div className="mt-8 border-0 border-t border-solid border-t-[#ececec] pb-28 pt-2 md:pb-24">
        <ChordEditor />
      </div>
      <MobileBottomBar />
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["chord", "common"])),
  },
});
