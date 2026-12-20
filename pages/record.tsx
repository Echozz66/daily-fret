import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { LoginOrRegist } from "@/components/LoginOrRegist";
import { PracticeRecorder } from "@/components/PracticeCheckin/PracticeRecorder";

export default function RecordPage() {
  const router = useRouter();
  const { user } = useSnapshot(appStore);
  const loggedIn = Boolean(user?.name);
  const mode = router.query.mode === "audio" ? "audio" : "video";

  return (
    <div className="bg-[#f7f7f4] text-[#26251e]">
      <Head>
        <title>录制</title>
      </Head>
      {!loggedIn ? (
        <div className="mx-auto flex max-w-lg items-center gap-2 px-4 pb-6 pt-8">
          <LoginOrRegist buttonClassName="!h-8 !w-16 !px-0 text-sm" />
          <Link
            href="/regist"
            className="inline-flex h-8 w-16 items-center justify-center rounded-full border border-[#e6e5e0] bg-[#f2f1ed] text-sm text-[#26251e]"
          >
            注册
          </Link>
        </div>
      ) : (
        <PracticeRecorder
          open
          initialMode={mode}
          onClose={() => {
            router.push("/").catch(() => undefined);
          }}
          onUploaded={() => {
            router.push("/").catch(() => undefined);
          }}
        />
      )}
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common", "user"])),
  },
});
