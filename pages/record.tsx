import Head from "next/head";
import { useRouter } from "next/router";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { LoginGate } from "@/components/LoginGate";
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
        <LoginGate description="录下来的练习会保存在这里，先登录。" />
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
