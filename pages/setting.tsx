import { Modal, message } from "antd";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { Preset } from "@/components/Preset";
import { LoginOrRegist } from "@/components/LoginOrRegist";
import { resetClientSession } from "@/utils/session";

export default function SettingPage() {
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const { user } = useSnapshot(appStore);

  return (
    <div className="mx-auto max-w-xl bg-white px-6 pb-20 pt-6 text-[#1a1a1a]">
      <Head>
        <title>设置</title>
      </Head>

      <Preset />

      <section className="flex items-center justify-between gap-4 border-0 border-b border-solid border-b-[#ececec] py-5">
        <span className="text-sm text-[#1a1a1a]">清空本机缓存</span>
        <button
          type="button"
          onClick={() => setClearOpen(true)}
          className="h-9 rounded-full border border-solid border-[#e5e5e5] bg-white px-4 text-xs text-[#1a1a1a]"
        >
          清空
        </button>
      </section>

      <section className="flex items-center justify-between gap-4 border-0 border-b border-solid border-b-[#ececec] py-5">
        <div className="min-w-0">
          <span className="text-sm text-[#1a1a1a]">当前账号</span>
          <span className="ml-2 text-xs text-[#737373]">
            {user.name || "未登录"}
          </span>
        </div>
        {user.name ? (
          <LoginOrRegist
            buttonType="default"
            buttonClassName="!h-9 !rounded-full !border-[#e5e5e5] !bg-white !px-4 !text-xs !text-[#1a1a1a]"
            logoutLabel="退出登录"
            confirmLogout
          />
        ) : (
          <div className="flex items-center gap-2">
            <LoginOrRegist
              buttonClassName="!h-9 !rounded-full !px-4 !text-xs"
              loginLabel="登录"
            />
            <Link
              href="/regist"
              className="inline-flex h-9 items-center justify-center rounded-full border border-solid border-[#e5e5e5] bg-[#f7f7f7] px-4 text-xs text-[#1a1a1a]"
            >
              注册
            </Link>
          </div>
        )}
      </section>

      <p className="mt-12 text-center text-[11px] text-[#9ca3af]">
        基于{" "}
        <a
          className="text-[#9ca3af] underline underline-offset-2"
          href="https://github.com/moayuisuda/two-moons"
          target="_blank"
          rel="noopener noreferrer"
        >
          MoonBox
        </a>{" "}
        二次开发 · GPL-3.0
      </p>

      <Modal
        title="清空本机缓存"
        open={clearOpen}
        confirmLoading={clearing}
        okText="清空"
        cancelText="取消"
        onOk={async () => {
          setClearing(true);
          try {
            await resetClientSession();
            localStorage.clear();
            message.success("已清空");
            window.location.reload();
          } finally {
            setClearing(false);
            setClearOpen(false);
          }
        }}
        onCancel={() => setClearOpen(false)}
      >
        <p className="text-sm text-[#737373]">云端记录不受影响。</p>
      </Modal>
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common", "user"])),
  },
});
