import Head from "next/head";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { TunerPanel } from "@/components/PracticeTools/TunerPanel";
import { MobileBottomBar } from "@/components/MobileBottomBar";

export default function TunerPanelPage() {
  return (
    <div className="mx-auto w-full max-w-md bg-white px-6 pb-28 pt-8 text-[#1a1a1a] md:pb-12 md:pt-10">
      <Head>
        <title>调音器</title>
      </Head>
      <TunerPanel hideTitle />
      <MobileBottomBar />
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common"])),
  },
});
