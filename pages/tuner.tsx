import Head from "next/head";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { TunerPanel } from "@/components/PracticeTools/TunerPanel";

export default function TunerPanelPage() {
  return (
    <div className="app-tool-page mx-auto w-full max-w-md bg-white px-6 text-[#1a1a1a]">
      <Head>
        <title>调音器</title>
      </Head>
      <TunerPanel hideTitle />
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common"])),
  },
});
