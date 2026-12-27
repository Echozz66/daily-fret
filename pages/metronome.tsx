import Head from "next/head";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { MetronomePanel } from "@/components/PracticeTools/MetronomePanel";
import { useRecorder } from "@/components/RecorderContext";

export default function MetronomePanelPage() {
  const { open: recorderOpen } = useRecorder();

  return (
    <div className="app-tool-page mx-auto w-full max-w-md bg-white px-6 text-[#1a1a1a]">
      <Head>
        <title>节拍器</title>
      </Head>
      <MetronomePanel hideTitle compact={recorderOpen} />
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common"])),
  },
});
