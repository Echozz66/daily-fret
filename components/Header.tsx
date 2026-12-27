import { useRouter } from "next/router";
import Link from "next/link";
import { Space } from "antd";
import { useContext } from "react";
import { useSnapshot } from "valtio";
import { StateContext } from "@/pages/_app";
import { appStore } from "@/stores/store";
import { CloudSyncOutlined } from "@ant-design/icons";
import { useTranslation } from "next-i18next";

const PAGE_TITLES: Record<string, string> = {
  "/practice": "视唱练耳",
  "/guitar-practice": "吉他指板",
  "/plan": "练习计划",
  "/chord": "和弦图",
  "/record": "录制",
  "/metronome": "节拍器",
  "/tuner": "调音器",
  "/tools": "节拍调音",
  "/setting": "设置",
  "/regist": "注册",
};

export const Header: React.FC = () => {
  const router = useRouter();
  const state = useContext(StateContext);
  const { user } = useSnapshot(state);
  const { isInit, syncing } = useSnapshot(appStore);
  const isLoggedIn = !!user?.name;
  const { t } = useTranslation("common");
  const pageTitle = PAGE_TITLES[router.pathname] ?? "Daily Fret";

  const getStatusDotStyle = () => {
    if (!isInit || syncing) {
      return "w-2 h-2 bg-[#f54e00] rounded-full transition duration-300";
    }
    return "w-2 h-2 bg-[#1a1a1a] rounded-full transition-all duration-300";
  };

  const getStatusTitle = () => {
    if (!isInit) {
      return t("初始化中");
    }
    if (syncing) {
      return t("正在同步");
    }
    return t("已登录");
  };

  const navItems = [
    { href: "/", label: "首页" },
    { href: "/record", label: "录一段" },
    { href: "/tools", label: "工具" },
    { href: "/setting", label: t("设置") },
  ];

  const fourPages = ["/", "/record", "/metronome", "/tuner"];
  const isFourPage = fourPages.includes(router.pathname);

  return (
    <header
      className="fixed top-0 z-30 w-full overflow-hidden border-0 border-b border-solid border-b-[#ececec] bg-[#ffffff] text-[#1a1a1a]"
      style={{
        height: "var(--app-header-offset)",
        paddingTop: "var(--safe-area-inset-top, 0px)",
      }}
    >
      <div
        className={`relative flex items-center justify-between text-sm ${
          isFourPage ? "px-6" : "px-4"
        }`}
        style={{
          height: "var(--app-header-height)",
        }}
      >
        <p className="page-title m-0 text-base font-medium text-[#1a1a1a] md:hidden">
          {router.pathname === "/" ? "Daily Fret" : pageTitle}
        </p>
        <Link
          href="/"
          className="page-title hidden text-base font-medium text-[#1a1a1a] md:inline"
        >
          Daily Fret
        </Link>
        <Space align="center">
          {router.pathname !== "/" && !isFourPage && (
            <Link href="/" className="text-sm text-[#1a1a1a] md:hidden">
              首页
            </Link>
          )}
          <nav className="hidden items-center gap-5 md:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`text-sm ${
                  router.pathname === item.href ||
                  (item.href === "/tools" &&
                    (router.pathname === "/metronome" ||
                      router.pathname === "/tuner"))
                    ? "text-[#1a1a1a]"
                    : "text-[#6f6d66]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          {isLoggedIn && !isFourPage && (
            <div className="mr-2 flex items-center">
              <div
                style={{
                  marginRight: -2,
                  marginTop: -8,
                }}
                className={getStatusDotStyle()}
                title={getStatusTitle()}
              ></div>
              <CloudSyncOutlined style={{ fontSize: 16, marginTop: 2 }} />
            </div>
          )}
        </Space>
      </div>
    </header>
  );
};
