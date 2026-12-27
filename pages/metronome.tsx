import Head from "next/head";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { MetronomePanel } from "@/components/PracticeTools/MetronomePanel";
import { MobileBottomBar } from "@/components/MobileBottomBar";

export default function MetronomePanelPage() {
  return (
    <div className="mx-auto w-full max-w-md bg-white px-6 pb-28 pt-8 text-[#1a1a1a] md:pb-12 md:pt-10">
      <Head>
        <title>节拍器</title>
      </Head>
      <MetronomePanel hideTitle />
      <MobileBottomBar />
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common"])),
  },
});
