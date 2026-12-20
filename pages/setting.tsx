import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button, Modal, message } from "antd";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { GetStaticProps } from "next";
import Head from "next/head";
import { dbManager } from "@/utils/indexedDB";
import { useState } from "react";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { Preset } from "@/components/Preset";
import { LoginOrRegist } from "@/components/LoginOrRegist";

const ghostBtn =
  "!rounded-full !border-[#e6e5e0] !bg-transparent !text-[#26251e] hover:!border-[#26251e] hover:!text-[#26251e]";

export default function SettingPage() {
  const { t } = useTranslation("common");
  const [isForceModalVisible, setIsForceModalVisible] = useState(false);
  const [isForcing, setIsForcing] = useState(false);
  const [isClearModalVisible, setIsClearModalVisible] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  // 强制推送版本功能
  const handleForcePushVersion = async () => {
    setIsForcing(true);
    try {
      // 获取所有本地数据
      const allLocalData = await dbManager.getAllItems();

      // 更新所有数据的时间戳为当前时间
      const currentTimestamp = Date.now();
      const updatedData = {};

      for (const item of allLocalData) {
        updatedData[item.key] = {
          value: item.value,
          timestamp: currentTimestamp,
        };
      }

      // 推送到服务器
      await dbManager.updateRemoteUserData(updatedData);

      message.success(t("强制推送成功"));
    } catch (error) {
      console.error("Force push failed:", error);
      message.error(t("强制推送失败"));
    } finally {
      setIsForcing(false);
      setIsForceModalVisible(false);
    }
  };

  const { user } = useSnapshot(appStore);

  return (
    <div className="mx-auto max-w-4xl px-4 py-5 md:px-8 md:py-8">
      <Head>
        <title>{t("设置")}</title>
      </Head>

      {process.env.NEXT_PUBLIC_BUILD_MODE !== "EXPORT" && (
        <section className="flex items-center justify-between border-b border-[#e6e5e0] py-5">
          <span>{t("语言 / Language")}</span>
          <LanguageSwitcher />
        </section>
      )}

      {user.token && (
        <section className="flex items-center justify-between gap-4 border-b border-[#e6e5e0] py-5">
          <div className="min-w-0">{t("一键推送版本")}</div>
          <Button
            className={ghostBtn}
            onClick={() => setIsForceModalVisible(true)}
          >
            {t("推送")}
          </Button>
        </section>
      )}

      <section className="flex items-center justify-between gap-4 border-b border-[#e6e5e0] py-5">
        <div className="min-w-0">{t("清空本地数据")}</div>
        <Button
          className={ghostBtn}
          onClick={() => setIsClearModalVisible(true)}
        >
          {t("清空")}
        </Button>
      </section>

      <Preset />

      {/* 版本信息 */}
      {process.env.NEXT_PUBLIC_VERSION && (
        <div className="mt-6 text-right text-sm text-[#6f6d66]">
          {t(`当前版本：V${process.env.NEXT_PUBLIC_VERSION}`)}
        </div>
      )}

      {user.token && (
        <div className="mt-6">
          <LoginOrRegist />
        </div>
      )}

      <Modal
        title={t("确认强制推送")}
        open={isForceModalVisible}
        onOk={handleForcePushVersion}
        onCancel={() => setIsForceModalVisible(false)}
        confirmLoading={isForcing}
        okText={t("确认")}
        cancelText={t("取消")}
      >
        <p>
          {t(
            "此操作将更新所有本地数据的时间戳并推送到服务器，确保您的数据不会被其他设备覆盖。是否继续？"
          )}
        </p>
      </Modal>

      <Modal
        title={t("确认清空本地数据")}
        open={isClearModalVisible}
        onOk={async () => {
          setIsClearing(true);
          try {
            localStorage.clear();
            await dbManager.clear();
            message.success(t("已清空本地数据"));
            window.location.reload();
          } catch (error) {
            console.error("Clear local data failed:", error);
            message.error(t("清空失败"));
          } finally {
            setIsClearing(false);
            setIsClearModalVisible(false);
          }
        }}
        onCancel={() => setIsClearModalVisible(false)}
        confirmLoading={isClearing}
        okText={t("确认")}
        cancelText={t("取消")}
      >
        <p>{t("清空后无法恢复，是否继续？")}</p>
      </Modal>
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => {
  return {
    props: {
      ...(await serverSideTranslations(locale ?? "zh", ["common", "user"])),
    },
  };
};
