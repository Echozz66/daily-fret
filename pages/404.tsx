import Head from "next/head";
import Link from "next/link";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { GetStaticProps } from "next";

export default function EmptyPage() {
  return (
    <div className="flex flex-col items-center px-4 py-16 md:p-16">
      <Head>
        <title>没有这个页面</title>
      </Head>
      <h1 className="page-title text-3xl">没有这个页面</h1>
      <Link
        href="/"
        className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-[#26251e] px-6 text-sm text-[#f7f7f4]"
      >
        回首页
      </Link>
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => {
  return {
    props: {
      ...(await serverSideTranslations(locale ?? "zh", ["common"])),
    },
  };
};
