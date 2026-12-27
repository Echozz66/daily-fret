// Modified 2026-12-20 for an unofficial MoonBox replica.
// Original work: moayuisuda/two-moons (GPL-3.0).
import "../theme/global.scss";

import type { AppProps } from "next/app";
import { Button, ConfigProvider, message } from "antd";
import { token } from "../theme/token";
import { Header } from "@/components/Header";
import { createContext, useEffect, useRef, useState } from "react";
import { api } from "@/services/api";
import { useSnapshot } from "valtio";
import { apiState } from "@/services/state";
import { appStore } from "@/stores/store";
import Head from "next/head";
import zhCN from "antd/locale/zh_CN";
import Script from "next/script";
import { NextPageWithLayout } from "@/typings/platform";
import { isTokenExpiringSoon } from "@/utils/tokenUtils";
import { resetClientSession } from "@/utils/session";
import { dbManager } from "@/utils/indexedDB";
import { GlobalPiano } from "@/components/GlobalPiano";
import { GlobalShare } from "@/components/GlobalShare";
import { isBrowser } from "@/utils/env";
import { MoaAudio } from "@/utils/MoaTone";
import { Footer } from "@/components/Footer";
import { RecordingFloat } from "@/components/PracticeCheckin/RecordingFloat";
import { useIsMobile } from "@/hooks/useIsMobile";
import { appWithTranslation } from "next-i18next";
import { planActions } from "@/stores/planStore";
import { SafeArea } from "capacitor-plugin-safe-area";
import { App } from "@capacitor/app";

const isAudiotimerBlock = async () => {
  await MoaAudio.getContext().resume();
  return new Promise((res) => {
    const curr = MoaAudio.getContext().currentTime;
    setTimeout(() => {
      const newCurr = MoaAudio.getContext().currentTime;
      if (newCurr === 0) res(false);
      if (curr === newCurr) res(true);
      return res(false);
    }, 50);
  });
};

export const StateContext = createContext({
  user: {
    id: "",
    name: "",
  } as {
    id?: string;
    name?: string;
  },
});

type AppPropsWithLayout = AppProps & {
  Component: NextPageWithLayout;
};

function MyApp({ Component, pageProps, router }: AppPropsWithLayout) {
  const mobile = useIsMobile();
  const practiceRoute = [
    "/",
    "/tools",
    "/record",
    "/metronome",
    "/tuner",
    "/chord",
    "/guitar-practice",
    "/practice",
    "/plan",
    "/setting",
    "/regist",
    "/404",
  ].includes(router.pathname);

  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  const { user } = useSnapshot(appStore);

  useEffect(() => {
    // @ts-ignore
    if (typeof window !== "undefined" && window.Capacitor) {
      (async () => {
        const { insets } = await SafeArea.getSafeAreaInsets();
        injectVars(insets);
        SafeArea.addListener("safeAreaChanged", ({ insets }) =>
          injectVars(insets)
        );
      })();

      App.addListener("backButton", () => {
        const currentRoute = routerRef.current;
        if (currentRoute.route !== "/") {
          currentRoute.back();
        } else {
          App.exitApp();
        }
      });
    }

    return () => {
      // @ts-ignore
      if (typeof window !== "undefined" && window.Capacitor) {
        App.removeAllListeners();
      }
    };
  }, []);

  function injectVars(insets) {
    message.config({ top: insets.top });
    for (const [key, value] of Object.entries(insets)) {
      document.documentElement.style.setProperty(
        `--safe-area-inset-${key}`,
        `${value}px`
      );
    }
  }

  const isIOS = () => {
    if (!isBrowser()) return false;
    const userAgent = navigator.userAgent;
    const platform = navigator.platform;
    if (/iPad|iPhone|iPod/.test(userAgent)) return true;
    return Boolean(
      (platform && /iPhone|iPod|iPad/.test(platform)) ||
      (userAgent.includes("Mac OS X") &&
        "maxTouchPoints" in navigator &&
        navigator.maxTouchPoints > 0)
    );
  };

  // 每 5 分钟主动检查 token 是否进入续期窗口，并同步更新 appStore.user.token
  const refreshTokenIfNeeded = async () => {
    if (!apiState.authToken || !isTokenExpiringSoon(apiState.authToken)) return;
    try {
      const res: any = await api.post("/user/refresh-token");
      if (res?.refreshed && res?.token) {
        const nextUser = {
          id: String(res.id),
          name: String(res.name || ""),
          token: String(res.token),
        };
        apiState.authToken = nextUser.token;
        appStore.user = nextUser;
        localStorage.setItem("auth", JSON.stringify(nextUser));
      }
    } catch {
      await resetClientSession();
    }
  };

  // 挂载后从 localStorage 恢复登录态（保持 SSR/CSR 首帧一致）
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("auth") || "null");
      if (saved?.token && saved?.id) {
        const restored = {
          id: String(saved.id),
          name: String(saved.name || ""),
          token: String(saved.token),
        };
        apiState.authToken = restored.token;
        appStore.user = restored;
      }
    } catch {
      localStorage.removeItem("auth");
    }
  }, []);

  // 按账号 ID 触发同步与计划初始化，避免 token 续期重复拉取
  useEffect(() => {
    appStore.isInit = false;
    if (user.id && apiState.authToken) {
      dbManager
        .initSync()
        .catch((error) => {
          console.error("Failed to sync data on login:", error);
        })
        .finally(() => {
          appStore.isInit = true;
          planActions.init();
        });
    } else {
      appStore.isInit = true;
      planActions.init();
    }
  }, [user.id]);

  useEffect(() => {
    if (!user.id || !apiState.authToken) return;
    void refreshTokenIfNeeded();
    const interval = setInterval(
      () => {
        void refreshTokenIfNeeded();
      },
      5 * 60 * 1000
    );
    return () => clearInterval(interval);
  }, [user.id]);

  const [showAudioReactivation, setShowAudioReactivation] = useState(false);

  useEffect(() => {
    if (!isBrowser()) return;
    let wasHidden = false;
    const handleVisibilityChange = () => {
      if (document.hidden) {
        wasHidden = true;
      } else if (wasHidden) {
        wasHidden = false;
        // /record 页面禁止弹音频恢复蒙层与 reload，避免中断录像
        if (isIOS() && !routerRef.current.pathname.startsWith("/record")) {
          setShowAudioReactivation(true);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const handleAudioReactivation = async () => {
    try {
      const blocked = await isAudiotimerBlock();
      if (blocked && !routerRef.current.pathname.startsWith("/record")) {
        router.reload();
      } else {
        setShowAudioReactivation(false);
      }
    } catch {
      if (!routerRef.current.pathname.startsWith("/record")) {
        router.reload();
      } else {
        setShowAudioReactivation(false);
      }
    }
  };

  return (
    <ConfigProvider
      theme={{ token, hashed: false }}
      locale={zhCN}
      button={{ autoInsertSpace: false }}
    >
      <StateContext.Provider value={appStore}>
        <Head>
          <meta
            name="viewport"
            content="width=device-width,initial-scale=1.0,user-scalable=no"
          />
          <meta
            name="description"
            content="Daily Fret：每天抱琴十分钟，记录练习、节拍调音与成长视频。"
          />
          <link rel="manifest" href="/manifest.json" />
          <meta name="theme-color" content="#ffffff" />
          <meta name="apple-mobile-web-app-capable" content="yes" />
          <meta
            name="apple-mobile-web-app-status-bar-style"
            content="default"
          />
          <meta name="apple-mobile-web-app-title" content="Daily Fret" />
          <meta name="mobile-web-app-capable" content="yes" />
          <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
          <link rel="apple-touch-icon" sizes="180x180" href="/apple-icon.png" />
          <title>Daily Fret</title>
        </Head>
        <Script id="disable-scroll-auto">
          {`
            if(location.href.indexOf('#')) {
              if (history.scrollRestoration) {
                history.scrollRestoration = 'manual';
              }
            }
          `}
        </Script>

        <div className="root practice-surface">
          <Header />
          <div style={{ height: "var(--app-header-offset)" }} />
          <RecordingFloat />
          {Component.getLayout ? (
            Component.getLayout(
              <Component key={router.asPath} {...pageProps} />
            )
          ) : (
            <Component key={router.asPath} {...pageProps} />
          )}
          {!practiceRoute && !mobile && <GlobalShare />}
          {!practiceRoute && !mobile && <GlobalPiano />}
          <Footer dark />
        </div>

        {showAudioReactivation && (
          <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-5 bg-[#1a1a1a]/90 px-6 text-center text-white">
            <p className="m-0 text-base font-medium">轻点恢复声音</p>
            <Button size="large" onClick={handleAudioReactivation}>
              恢复
            </Button>
          </div>
        )}
      </StateContext.Provider>
    </ConfigProvider>
  );
}

export default appWithTranslation(MyApp);
