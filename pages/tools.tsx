import Head from "next/head";
import Link from "next/link";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { MetronomePanel } from "@/components/PracticeTools/MetronomePanel";
import { TunerPanel } from "@/components/PracticeTools/TunerPanel";

export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-8 pt-5 md:px-6 md:pt-8">
      <Head>
        <title>节拍调音</title>
      </Head>
      <h1 className="page-title mb-8 hidden text-center text-3xl md:block md:text-4xl">
        节拍调音
      </h1>
      <div className="grid gap-12 md:grid-cols-2 md:items-start md:gap-10">
        <MetronomePanel />
        <TunerPanel />
      </div>
      <div className="mt-12 border-t border-[#e6e5e0] pt-5">
        <div className="flex flex-col gap-3 text-sm text-[#6f6d66]">
          <Link href="/guitar-practice">吉他指板</Link>
          <Link href="/chord">和弦图</Link>
          <Link href="/practice">视唱练耳</Link>
          <Link href="/plan">练习计划</Link>
          <Link href="/setting">设置</Link>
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
