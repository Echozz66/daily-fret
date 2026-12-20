import Head from "next/head";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { MetronomePanel } from "@/components/PracticeTools/MetronomePanel";
import { TunerPanel } from "@/components/PracticeTools/TunerPanel";

export default function ToolsPage() {
  return (
    <div className="mx-auto grid max-w-5xl gap-4 px-4 pb-6 pt-5 md:grid-cols-2 md:px-6">
      <Head>
        <title>节拍调音</title>
      </Head>
      <MetronomePanel />
      <TunerPanel />
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common"])),
  },
});
