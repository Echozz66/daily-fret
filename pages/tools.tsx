import Head from "next/head";
import Link from "next/link";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { MetronomePanel } from "@/components/PracticeTools/MetronomePanel";
import { TunerPanel } from "@/components/PracticeTools/TunerPanel";

const LINKS = [
  { href: "/guitar-practice", label: "吉他指板" },
  { href: "/chord", label: "和弦图" },
  { href: "/practice", label: "视唱练耳" },
  { href: "/plan", label: "练习计划" },
  { href: "/setting", label: "设置" },
] as const;

export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-5xl bg-white px-4 pb-10 pt-5 text-[#1a1a1a] md:px-6 md:pt-8">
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
      <div className="mt-12 grid grid-cols-2 gap-2 border-0 border-t border-solid border-t-[#ececec] pt-6 md:grid-cols-5">
        {LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex h-11 items-center justify-center rounded-2xl bg-[#f7f7f7] text-sm text-[#1a1a1a] transition-colors hover:bg-[#ececec]"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common"])),
  },
});
