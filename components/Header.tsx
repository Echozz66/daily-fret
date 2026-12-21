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
  "/tools": "节拍调音",
  "/setting": "设置",
  "/regist": "注册",
  "/session": "练琴",
};

export const Header: React.FC = () => {
  const router = useRouter();
  const state = useContext(StateContext);
  const { user } = useSnapshot(state);
  const { isInit, syncing } = useSnapshot(appStore);
  const isLoggedIn = !!user?.name;
  const { t } = useTranslation("common");
  const pageTitle = PAGE_TITLES[router.pathname] ?? "练琴打卡";

  const getStatusDotStyle = () => {
    if (!isInit || syncing) {
      return "w-2 h-2 bg-[#f54e00] rounded-full transition duration-300";
    }
    return "w-2 h-2 bg-[#26251e] rounded-full transition-all duration-300";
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
    { href: "/session", label: "练琴" },
    { href: "/practice", label: "视唱练耳" },
    { href: "/session#fretboard", label: "吉他指板" },
    { href: "/plan", label: "练习计划" },
    { href: "/chord", label: "和弦图" },
    { href: "/record", label: "录制" },
    { href: "/tools", label: "节拍调音" },
    { href: "/setting", label: t("设置") },
  ];

  return (
    <header
      className="fixed top-0 z-30 w-full overflow-hidden border-0 border-b border-solid border-b-[#e6e5e0] bg-[#f7f7f4] text-[#26251e]"
      style={{
        height: "var(--app-header-offset)",
        paddingTop: "var(--safe-area-inset-top, 0px)",
      }}
    >
      <div
        className="relative flex items-center justify-between px-4 text-sm"
        style={{
          height: "var(--app-header-height)",
        }}
      >
        <Link
          href="/"
          className="page-title hidden text-base text-[#26251e] md:inline"
        >
          练琴打卡
        </Link>
        <p className="page-title m-0 text-base text-[#26251e] md:hidden">
          {router.pathname === "/" ? "今天练琴" : pageTitle}
        </p>
        <Space align="center">
          {router.pathname !== "/" && (
            <Link
              href="/"
              className="inline-flex min-h-11 min-w-11 items-center justify-center px-2 text-sm text-[#26251e] md:hidden"
            >
              首页
            </Link>
          )}
          {router.pathname !== "/session" && (
            <Link
              href="/session"
              className="inline-flex min-h-11 min-w-11 items-center justify-center px-2 text-sm text-[#26251e] md:hidden"
            >
              练琴
            </Link>
          )}
          <nav className="hidden items-center gap-5 md:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex min-h-11 items-center text-sm ${
                  (
                    item.href.includes("#")
                      ? router.asPath === item.href
                      : router.pathname === item.href
                  )
                    ? "text-[#26251e]"
                    : "text-[#6f6d66]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          {isLoggedIn && (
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
