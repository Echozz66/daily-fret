// Modified 2026-12-20 for an unofficial MoonBox replica.
// Original work: moayuisuda/two-moons (GPL-3.0).
import { checkPWA } from "@/utils/env";
import { Drawer, message } from "antd";
import { useEffect, useState } from "react";

export const Footer = ({ dark = false }: { dark?: boolean }) => {
  const [isPWA, setIsPWA] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);

  const getDocumentUrl = () => {
    if (typeof navigator === "undefined") {
      return "https://docs.qq.com/doc/DV0tsUmRxcXBHQVpG";
    }
    const userAgent = navigator.userAgent;
    const platform = navigator.platform;
    if (
      /iPad|iPhone|iPod/.test(userAgent) ||
      (platform && /iPhone|iPod|iPad/.test(platform)) ||
      (userAgent.includes("Mac OS X") &&
        "maxTouchPoints" in navigator &&
        navigator.maxTouchPoints > 0)
    ) {
      return "https://docs.qq.com/doc/DV2FHS2NKSUFBWEFF";
    }
    if (/Android/.test(userAgent)) {
      return "https://docs.qq.com/doc/DV3Nmd1pjUGtYa0dF";
    }
    return "https://docs.qq.com/doc/DV0tsUmRxcXBHQVpG";
  };

  useEffect(() => {
    setIsPWA(checkPWA());
    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    const handleChange = () => setIsPWA(checkPWA());
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleChange);
    } else {
      mediaQuery.addListener(handleChange);
    }
    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener("change", handleChange);
      } else {
        mediaQuery.removeListener(handleChange);
      }
    };
  }, []);

  return (
    <footer
      className={`mt-auto px-4 pt-8 text-center text-xs font-thin text-gray-500 ${
        dark ? "bg-[#f7f7f4]" : ""
      }`}
      style={{
        paddingBottom: "calc(1.25rem + var(--safe-area-inset-bottom, 0px))",
      }}
    >
      <p className="m-0 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <a
          href="mailto:874706277@qq.com"
          className="text-primary"
          onClick={() => {
            navigator.clipboard.writeText("874706277@qq.com");
            message.success("邮箱已复制到剪贴板");
          }}
        >
          邮箱
        </a>
        <a
          className="text-primary"
          target="_blank"
          rel="noopener noreferrer"
          href="https://qm.qq.com/q/pg9r0NBoYK"
        >
          群聊
        </a>
        <a
          className="text-primary"
          target="_blank"
          rel="noopener noreferrer"
          href="https://music-theory.aizcutei.com/"
        >
          自由派音乐理论
        </a>
        <a
          className="text-primary"
          target="_blank"
          rel="noopener noreferrer"
          href="https://dtmwiki.cn/"
        >
          DTMwiki
        </a>
        {!isPWA && (
          <button
            type="button"
            className="border-0 bg-transparent p-0 text-xs text-primary"
            onClick={() => setDrawerVisible(true)}
          >
            添加到桌面
          </button>
        )}
      </p>
      <p className="mb-0 mt-3">
        根据 MoonBox 产品二次开发，感谢作者{" "}
        <a
          className="text-primary"
          href="https://github.com/moayuisuda"
          target="_blank"
          rel="noopener noreferrer"
        >
          moayuisuda
        </a>
        。
      </p>
      <p className="mb-0 mt-2">
        Copyright © 2025 moayuisuda. All rights reserved.
      </p>
      <p className="mb-0 mt-2">
        非官方副本：基于{" "}
        <a
          className="text-primary"
          href="https://github.com/moayuisuda/two-moons"
          target="_blank"
          rel="noopener noreferrer"
        >
          moayuisuda/two-moons
        </a>{" "}
        的 GPL-3.0 公开源码构建，不是原作者官方站点。
      </p>
      <Drawer
        title="安装"
        placement="bottom"
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        height="80vh"
        className="add-to-desktop-drawer"
        bodyStyle={{ padding: 0 }}
      >
        <iframe
          src={getDocumentUrl()}
          style={{ width: "100%", height: "100%", border: "none" }}
        />
      </Drawer>
    </footer>
  );
};
