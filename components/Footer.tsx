// Modified 2026-12-20 for an unofficial MoonBox replica.
// Original work: moayuisuda/two-moons (GPL-3.0).
import { checkPWA } from "@/utils/env";
import { useRouter } from "next/router";
import { Drawer } from "antd";
import { useEffect, useState } from "react";

export const Footer = ({ dark = false }: { dark?: boolean }) => {
  const [isPWA, setIsPWA] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const router = useRouter();
  // 首页、录制、节拍器、调音器四个界面保持干净，不显示页脚
  const hidden = ["/", "/record", "/metronome", "/tuner"].includes(
    router.pathname
  );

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

  if (hidden) return null;

  return (
    <footer
      className={`mt-auto px-4 pt-3 text-center text-xs font-thin text-gray-400 ${
        dark ? "bg-[#ffffff]" : ""
      }`}
      style={{
        paddingBottom: "calc(0.75rem + var(--safe-area-inset-bottom, 0px))",
      }}
    >
      <p className="mx-auto mb-0 max-w-lg text-center text-[11px] leading-5 text-[#6f6d66]">
        根据 MoonBox 产品二次开发，感谢作者{" "}
        <a
          className="text-[#26251e]"
          href="https://github.com/moayuisuda"
          target="_blank"
          rel="noopener noreferrer"
        >
          moayuisuda
        </a>
        。
      </p>
      {!isPWA && (
        <button
          type="button"
          className="mt-2 border-0 bg-transparent p-0 text-[11px] text-[#6f6d66]"
          onClick={() => setDrawerVisible(true)}
        >
          添加到桌面
        </button>
      )}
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
