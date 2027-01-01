// Modified 2026-12-20 for an unofficial MoonBox replica.
// Original work: moayuisuda/two-moons (GPL-3.0).
// import "../styles/antd.css";
import "../theme/global.scss";

import type { AppProps } from "next/app";
import { Button, ConfigProvider, Divider, theme } from "antd";
import { token } from "../theme/token";
import { AppNav } from "@/components/MobileBottomBar";
import { DrawerTool, RecorderContext } from "@/components/RecorderContext";
import { isSpaceActivatable, isTypingTarget } from "@/utils/keyboard";
import { MetronomeContext } from "@/components/MetronomeContext";
import { useMetronome } from "@/hooks/useMetronome";
import { PracticeRecorder } from "@/components/PracticeCheckin/PracticeRecorder";
import { recordingActions, recordingSession } from "@/stores/recordingSession";
// Mooner 入口暂关，组件与接口保留，后续接入 AI 时再打开
// import { UniversalSearchFloat } from "@/components/UniversalSearchFloat";
import { createContext, useEffect, useState, useRef } from "react";
import { api } from "@/services/api";
import { useSnapshot } from "valtio";
import { apiState } from "@/services/state";
import { appStore } from "@/stores/store";
import Head from "next/head";
import zhCN from "antd/locale/zh_CN";
import enUS from "antd/locale/en_US";
import Script from "next/script";
import { NextPageWithLayout } from "@/typings/platform";
import { saveLastRoute, shouldRedirectToLastRoute } from "@/utils/routeMemory";
import { isTokenExpired, isTokenExpiringSoon } from "@/utils/tokenUtils";
import { shouldSkipLocalAutoLogin } from "@/utils/localAuth";
import { dbManager, db } from "@/utils/indexedDB";
import { GlobalPiano } from "@/components/GlobalPiano";
import { GlobalShare } from "@/components/GlobalShare";
import { checkPWA, isBrowser } from "@/utils/env";
import { MoaAudio } from "@/utils/MoaTone";
import { Footer } from "@/components/Footer";
import { RecordingFloat } from "@/components/PracticeCheckin/RecordingFloat";
import { useIsMobile } from "@/hooks/useIsMobile";
import { appWithTranslation } from "next-i18next";
import { useTranslation } from "next-i18next";
import { planActions } from "@/stores/planStore";
import { SafeArea } from "capacitor-plugin-safe-area";
import { App } from "@capacitor/app";
import { message } from "antd";

// 开发环境下导入 vConsole
if (process.env.NODE_ENV === "development" && typeof window !== "undefined") {
  // import("vconsole").then((VConsole) => {
  // new VConsole.default();
  // });
}

const isAudiotimerBlock = async () => {
  await MoaAudio.getContext().resume();

  return new Promise((res) => {
    const curr = MoaAudio.getContext().currentTime;
    setTimeout(() => {
      const newCurr = MoaAudio.getContext().currentTime;
      if (newCurr === 0) res(false);
      console.log(JSON.stringify({ curr, newCurr }));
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
  const isHome = router.route === "/";
  const mobile = useIsMobile();
  const metro = useMetronome(80);
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<DrawerTool | null>(null);
  const closeRecorder = () => {
    setRecorderOpen(false);
    setActiveTool(null); // 面板卸载，调音器麦克风随之释放
    // /record 页的设备由页面自己管，关抽屉不动它
    if (router.pathname === "/record") return;
    const phase = recordingSession.phase;
    if (phase === "ready" || phase === "starting") {
      recordingActions.teardown();
    } else if (phase === "preview" || phase === "uploading") {
      recordingActions.releaseStream();
    }
  };
  const toggleRecorder = () =>
    recorderOpen ? closeRecorder() : setRecorderOpen(true);
  const toggleTool = (tool: DrawerTool) => {
    if (recorderOpen && activeTool === tool) {
      setActiveTool(null);
      return;
    }
    setRecorderOpen(true);
    setActiveTool(tool);
  };
  // /record 页自带录制界面，抽屉在那里不渲染，避免双实例抢设备
  const recorderVisible = recorderOpen && router.pathname !== "/record";
  // 全局空格开关节拍器；useMetronome 返回对象每次渲染都变，用 ref 稳住监听
  const metroRef = useRef(metro);
  useEffect(() => {
    metroRef.current = metro;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      const el = document.activeElement;
      // 输入中或焦点在可激活元素上时，空格让位给元素自身行为
      if (isTypingTarget(el) || isSpaceActivatable(el)) return;
      event.preventDefault();
      metroRef.current.toggle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  useEffect(() => {
    // 页面内 position:fixed 的元素（如和弦图的收藏栏）相对视口定位，
    // 通过这个变量让它们给抽屉让出宽度（仅 md+ 抽屉才是侧栏）
    document.documentElement.style.setProperty(
      "--recorder-drawer-w",
      recorderVisible ? "440px" : "0px"
    );
  }, [recorderVisible]);
  useEffect(() => {
    // 自托管场景（localhost / 局域网 IP）注销 service worker，
    // 避免旧 SW 在服务器重启间隙把缓存的旧 bundle 又喂给页面
    const host = window.location.hostname;
    const isLocal =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.startsWith("192.168.") ||
      host.startsWith("10.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    if (
      typeof navigator !== "undefined" &&
      navigator.serviceWorker &&
      isLocal
    ) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          registrations.forEach((registration) => registration.unregister())
        )
        .catch(() => undefined);
    }
  }, []);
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
  const [loading, setLoading] = useState(true);

  // Ref to access current router in callbacks
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  const { user } = useSnapshot(appStore);
  const { t, i18n } = useTranslation("common");
  const locale = i18n.language;

  useEffect(() => {
    // 仅客户端（Capacitor）才执行
    // @ts-ignore
    if (typeof window !== "undefined" && window.Capacitor) {
      (async () => {
        const { insets } = await SafeArea.getSafeAreaInsets();
        injectVars(insets);
        // 实时更新
        SafeArea.addListener("safeAreaChanged", ({ insets }) =>
          injectVars(insets)
        );
      })();

      // Handle back button
      App.addListener("backButton", ({ canGoBack }) => {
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
  // 注入 CSS 变量
  function injectVars(insets) {
    message.config({
      top: insets.top,
    });
    for (const [key, value] of Object.entries(insets)) {
      document.documentElement.style.setProperty(
        `--safe-area-inset-${key}`,
        `${value}px`
      );
    }
  }

  // 根据语言设置 Ant Design 的 locale
  const antdLocale = locale === "en" ? enUS : zhCN;
  // 检测是否为iOS系统
  const isIOS = () => {
    if (!isBrowser()) return false;
    const userAgent = navigator.userAgent;
    const platform = navigator.platform;

    // 检测iOS设备（包括桌面模式）
    if (/iPad|iPhone|iPod/.test(userAgent)) {
      return true;
    }

    // iOS 13+ 桌面模式检测：用户代理显示为Mac但平台仍为iOS设备
    // 或者检测触摸支持 + Mac平台（可能是iPad桌面模式）
    if (
      (platform && /iPhone|iPod|iPad/.test(platform)) ||
      (userAgent.includes("Mac OS X") &&
        "maxTouchPoints" in navigator &&
        navigator.maxTouchPoints > 0)
    ) {
      return true;
    }

    return false;
  };

  // 主动刷新token
  const refreshTokenIfNeeded = async () => {
    if (apiState.authToken && isTokenExpiringSoon(apiState.authToken)) {
      try {
        const response = await api.post("/user/refresh-token");
        const { token, name, id, refreshed } = response;

        if (refreshed) {
          apiState.authToken = token;
          localStorage.setItem("auth", JSON.stringify({ token, name, id }));
        }
      } catch (error) {
        console.log("主动刷新token失败:", error);
        // 刷新失败时清除认证信息
        apiState.authToken = "";
        appStore.user = { id: "", name: "" };
        localStorage.removeItem("auth");
      }
    }
  };

  const localAutoLoginAttempted = useRef(false);

  // 初始化和认证
  useEffect(() => {
    api
      .post("/get-ai-token")
      .then((res) => {
        apiState.moonToken = (res as any).token;
      })
      .catch(() => {
        apiState.moonToken = "";
      });

    let cancelled = false;

    const restoreAuth = async () => {
      let saved: { id?: string; name?: string; token?: string } | null = null;
      try {
        saved = JSON.parse(localStorage.getItem("auth") || "null");
      } catch {
        localStorage.removeItem("auth");
      }

      const hasValidAuth = Boolean(
        saved?.token && !isTokenExpired(saved.token)
      );
      if (
        !hasValidAuth &&
        !localAutoLoginAttempted.current &&
        !shouldSkipLocalAutoLogin()
      ) {
        localAutoLoginAttempted.current = true;
        try {
          const res = await api.post("/user/local-auto-login");
          if (res?.token) {
            saved = res;
            localStorage.setItem("auth", JSON.stringify(res));
          }
        } catch {
          // 未开启或被服务端拒绝时保持未登录
        }
      }

      if (cancelled) return;

      if (saved?.token) {
        appStore.user = {
          id: saved.id || "",
          name: saved.name || "",
          token: saved.token,
        };
        apiState.authToken = saved.token;
      }

      appStore.isInit = false;

      if (appStore.user.token) {
        try {
          // 用户已登录，触发数据同步
          dbManager
            .initSync()
            .catch((error) => {
              console.error("Failed to sync data on login:", error);
            })
            .finally(() => {
              if (!cancelled) {
                appStore.isInit = true;
                planActions.init();
              }
            });
        } catch (e) {
          localStorage.removeItem("auth");
        }
      } else {
        appStore.isInit = true;
        planActions.init();
      }
    };

    restoreAuth();
    return () => {
      cancelled = true;
    };
  }, [user.token]);

  // 定时检查token过期状态
  useEffect(() => {
    if (!apiState.authToken) return;

    // 立即检查一次
    refreshTokenIfNeeded();

    // 每5分钟检查一次
    const interval = setInterval(refreshTokenIfNeeded, 5 * 1000);

    return () => clearInterval(interval);
  }, [user.token]);

  // 路由记忆和自动重定向
  useEffect(() => {
    const redirectRoute = shouldRedirectToLastRoute(router.asPath);
    if (redirectRoute) {
      router.replace(redirectRoute).finally(() => {
        setLoading(false);
      });
      return;
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    const handleRouteChangeComplete = (url) => {
      console.log("Route change complete:", url);
      saveLastRoute(url);
    };

    router.events.on("routeChangeComplete", handleRouteChangeComplete);

    return () => {
      router.events.off("routeChangeComplete", handleRouteChangeComplete);
    };
  }, [router]);

  useEffect(() => {
    const initializeAudioResources = async () => {
      await appStore.resourceManager.initialize();
      const allResourceIds = appStore.resourceManager.getAllResourceIds();
      await appStore.resourceManager.loadCachedResources(allResourceIds);
    };

    initializeAudioResources().catch(console.error);
  }, []);

  // 音频重新激活状态
  const [showAudioReactivation, setShowAudioReactivation] = useState(false);

  // 页面可见性检测，从后台重新打开时触发相应逻辑
  useEffect(() => {
    if (!isBrowser()) return;

    let wasHidden = false;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        // 页面隐藏时标记状态
        wasHidden = true;
      } else {
        // 页面显示时检查是否从后台切回
        if (wasHidden) {
          if (isIOS()) {
            // iOS设备显示音频重新激活提示
            setShowAudioReactivation(true);
          } else {
            // 其他设备直接重新加载
            // router.reload();
          }
          wasHidden = false;
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // 处理音频重新激活
  const handleAudioReactivation = async () => {
    try {
      const blocked = await isAudiotimerBlock();
      if (blocked) {
        router.reload();
      } else {
        setShowAudioReactivation(false);
      }
    } catch (error) {
      console.error(t("音频重新激活失败:"), error);
      // 如果音频重新激活失败，则重新加载页面
      router.reload();
    }
  };

  return (
    <MetronomeContext.Provider value={metro}>
      <RecorderContext.Provider
        value={{
          open: recorderOpen,
          activeTool,
          toggleTool,
        }}
      >
        <ConfigProvider
          theme={{ token, hashed: false }}
          locale={antdLocale}
          button={{ autoInsertSpace: false }}
        >
          <StateContext.Provider value={appStore}>
            <Head>
              {/* <script type="text/javascript" src="//api.tongjiniao.com/c?_=622560626766118912" async></script> */}
              <meta
                name="viewport"
                content="width=device-width,initial-scale=1.0,user-scalable=no"
              />
              <meta
                name="description"
                content="练琴打卡：视唱练耳、吉他指板、和弦图、节拍调音和练习记录。"
              />

              {/* PWA Meta Tags */}
              <link rel="manifest" href="/manifest.json" />
              <meta name="theme-color" content="#ffffff" />
              <meta name="apple-mobile-web-app-capable" content="yes" />
              <meta
                name="apple-mobile-web-app-status-bar-style"
                content="default"
              />
              <meta name="apple-mobile-web-app-title" content="Daily Fret" />
              <meta name="mobile-web-app-capable" content="yes" />
              <meta name="msapplication-TileColor" content="#000000" />
              <meta name="msapplication-tap-highlight" content="no" />

              {/* Icons */}
              <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
              <link
                rel="apple-touch-icon"
                sizes="180x180"
                href="/apple-icon.png"
              />
              <link rel="manifest" href="/manifest.json" />

              <title>Daily Fret</title>
            </Head>
            {/* Replica change 2026-12-20: original site analytics omitted so this copy does not send traffic to the original author's property. */}
            <Script id="disable-scroll-auto">
              {`
            if(location.href.indexOf('#')) {
                if (history.scrollRestoration) {
                  history.scrollRestoration = 'manual';
                }
              }
          `}
            </Script>

            <div
              style={{
                // fontFamily: `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif,'Apple Color Emoji','Segoe UI Emoji','Segoe UI Symbol','Noto Color Emoji'`,
                height: "100vh",
                width: "100vw",
                position: "fixed",
                zIndex: 999,
                top: 0,
                opacity: 0.9,
                left: 0,
                backgroundColor: "#ffffff",
                color: "#1a1a1a",
                display: loading ? "flex" : "none",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto",
              }}
            >
              加载中
            </div>
            {recorderVisible && (
              <section className="drawer-from-left fixed bottom-0 left-0 right-0 top-[var(--app-header-offset)] z-20 overflow-y-auto bg-white md:right-auto md:w-[440px] md:border-r md:border-[#ececec]">
                <PracticeRecorder
                  open
                  onClose={closeRecorder}
                  onUploaded={closeRecorder}
                />
              </section>
            )}
            {metro.playing &&
              router.pathname !== "/metronome" &&
              !recorderVisible && (
                <button
                  type="button"
                  onClick={metro.toggle}
                  aria-label="停止节拍器"
                  className="fixed bottom-6 left-6 z-30 flex h-10 items-center gap-2 rounded-full border border-[#ececec] bg-white px-4 text-xs text-[#1a1a1a] shadow-[0_2px_12px_rgba(0,0,0,0.06)]"
                >
                  <span className="h-2 w-2 rounded-full bg-[#1a1a1a]" />
                  <span className="tabular-nums">{metro.bpm}</span>
                  <span>停止</span>
                </button>
              )}
            <div className={recorderVisible ? "md:ml-[440px]" : ""}>
              <div className="root practice-surface">
                <div style={{ height: "var(--app-header-offset)" }} />
                <div className="h-10 md:hidden" />
                <RecordingFloat />
                <main className="app-shell-main">
                  {Component.getLayout ? (
                    Component.getLayout(<Component {...pageProps} />)
                  ) : (
                    <Component {...pageProps} />
                  )}
                </main>
                {/* <UniversalSearchFloat /> */}
                {!practiceRoute && !mobile && <GlobalShare />}
                {!practiceRoute && !mobile && <GlobalPiano />}
                {!practiceRoute && <Footer dark />}
                <AppNav
                  recorderOpen={recorderOpen}
                  onToggleRecorder={toggleRecorder}
                />
              </div>
            </div>

            {/* iOS音频重新激活蒙层 */}
            {showAudioReactivation && (
              <div
                style={{
                  position: "fixed",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: "rgba(0, 0, 0, 0.8)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  zIndex: 9999,
                  color: "white",
                  flexDirection: "column",
                  gap: "20px",
                  padding: "20px",
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: "18px", fontWeight: "bold" }}>
                  {t("音频需要重新激活")}
                </div>
                <div style={{ fontSize: "14px", opacity: 0.8 }}>
                  {t("为确保音频功能正常工作，请重新激活音频")}
                </div>
                <Button size="large" onClick={handleAudioReactivation}>
                  {t("点击重新激活音频")}
                </Button>
              </div>
            )}
          </StateContext.Provider>
        </ConfigProvider>
      </RecorderContext.Provider>
    </MetronomeContext.Provider>
  );
}

export default appWithTranslation(MyApp);
