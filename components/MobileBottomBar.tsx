import Link from "next/link";
import { useRouter } from "next/router";
import { useRecorder } from "@/components/RecorderContext";

const MODULES = [
  { href: "/practice", label: "视唱练耳" },
  { href: "/guitar-practice", label: "吉他指板" },
  { href: "/chord", label: "和弦图" },
  { href: "/practice#rhythm", label: "节奏练习" },
] as const;

const TOOLS = [
  {
    href: "/metronome",
    label: "节拍器",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden
      >
        <path d="M7.5 20L10.5 4.5H13.5L16.5 20H7.5Z" />
        <path d="M12 17L15.5 8" />
      </svg>
    ),
  },
  {
    href: "/tuner",
    label: "调音器",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden
      >
        <path d="M9 4V10C9 11.66 10.34 13 12 13C13.66 13 15 11.66 15 10V4" />
        <path d="M12 13V20" />
        <path d="M9.5 20H14.5" />
      </svg>
    ),
  },
] as const;

function SettingsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33 1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82 1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}

// 全端统一导航：桌面顶栏四模块直达 + 工具与录制，手机底部工具三入口与顶部模块条。
export function AppNav({
  recorderOpen = false,
  onToggleRecorder,
}: {
  recorderOpen?: boolean;
  onToggleRecorder?: () => void;
}) {
  const router = useRouter();
  const { tunerOpen, toggleTuner } = useRecorder();
  // 录制抽屉打开或在 /record 页时，调音器入口改为就地开关面板，不再跳走
  const tunerInPlace = recorderOpen || router.pathname === "/record";
  const isModuleActive = (href: string) =>
    href.includes("#")
      ? router.asPath === href
      : router.pathname === href && !router.asPath.includes("#");

  return (
    <>
      {/* 手机顶部品牌栏 */}
      <header className="fixed left-0 right-0 top-0 z-30 flex h-[var(--app-header-offset)] items-center justify-between border-b border-[#ececec] bg-white px-6 text-[#1a1a1a] md:hidden">
        <Link href="/" className="text-base font-medium">
          Daily Fret
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleRecorder}
            aria-label={recorderOpen ? "收起录制" : "录制"}
            aria-pressed={recorderOpen}
            className={`h-9 rounded-[10px] px-3 text-sm ${
              recorderOpen
                ? "bg-[#1a1a1a] text-white"
                : "bg-[#f7f7f7] text-[#1a1a1a]"
            }`}
          >
            {recorderOpen ? "收起" : "录制"}
          </button>
          <Link
            href="/setting"
            aria-label="设置"
            className="flex h-9 w-9 items-center justify-center text-[#737373]"
          >
            <SettingsIcon />
          </Link>
        </div>
      </header>

      {/* 手机模块条 */}
      <div className="fixed left-0 right-0 top-[var(--app-header-offset)] z-20 flex items-center gap-6 overflow-x-auto border-b border-[#ececec] bg-white px-6 text-sm md:hidden">
        {MODULES.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex h-10 shrink-0 items-center border-b-2 ${
              isModuleActive(item.href)
                ? "border-[#1a1a1a] font-medium text-[#1a1a1a]"
                : "border-transparent text-[#737373]"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>

      {/* 手机底部工具导航 */}
      <nav
        aria-label="底部工具栏"
        className="fixed bottom-0 left-0 right-0 z-30 grid h-[62px] grid-cols-3 items-center border-t border-[#ececec] bg-white md:hidden"
        style={{ paddingBottom: "var(--safe-area-inset-bottom, 0px)" }}
      >
        {[{ href: "/", label: "首页", icon: <HomeIcon /> }, ...TOOLS].map(
          (item) => {
            const inPlace = item.href === "/tuner" && tunerInPlace;
            const active = inPlace ? tunerOpen : router.pathname === item.href;
            const itemClass = `flex h-full min-h-[44px] cursor-pointer flex-col items-center justify-center gap-1 text-[11px] transition-colors duration-200 ${
              active ? "font-medium text-[#1a1a1a]" : "text-[#737373]"
            }`;
            if (inPlace) {
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={toggleTuner}
                  aria-pressed={tunerOpen}
                  aria-label={item.label}
                  className={itemClass}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={itemClass}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          }
        )}
      </nav>

      {/* 桌面左侧垂直居中悬浮工具栏（对应手机底部三入口）；抽屉打开时右移让位 */}
      <nav
        aria-label="快捷工具"
        className={`fixed top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 md:flex ${
          recorderOpen ? "left-[464px]" : "left-6"
        }`}
      >
        {[{ href: "/", label: "首页", icon: <HomeIcon /> }, ...TOOLS].map(
          (item) => {
            const inPlace = item.href === "/tuner" && tunerInPlace;
            const active = inPlace ? tunerOpen : router.pathname === item.href;
            const itemClass = `flex h-12 w-12 items-center justify-center rounded-full border shadow-[0_2px_12px_rgba(0,0,0,0.06)] transition-colors duration-150 ${
              active
                ? "border-[#1a1a1a] bg-[#1a1a1a] text-white"
                : "border-[#ececec] bg-white text-[#737373] hover:border-[#1a1a1a] hover:text-[#1a1a1a]"
            }`;
            if (inPlace) {
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={toggleTuner}
                  aria-pressed={tunerOpen}
                  aria-label={item.label}
                  title={item.label}
                  className={itemClass}
                >
                  {item.icon}
                </button>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                title={item.label}
                className={itemClass}
              >
                {item.icon}
              </Link>
            );
          }
        )}
      </nav>

      {/* 桌面顶部导航 */}
      <nav
        aria-label="主导航"
        className="fixed left-0 right-0 top-0 z-30 hidden h-[var(--app-header-offset)] items-center justify-between border-b border-[#ececec] bg-white px-8 text-[#1a1a1a] md:flex"
      >
        <Link href="/" className="text-base font-medium">
          Daily Fret
        </Link>
        <div className="flex h-full items-center gap-8">
          {MODULES.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isModuleActive(item.href) ? "page" : undefined}
              className={`flex h-full cursor-pointer items-center border-b-2 text-sm transition-colors duration-150 ${
                isModuleActive(item.href)
                  ? "border-[#1a1a1a] font-medium text-[#1a1a1a]"
                  : "border-transparent text-[#737373] hover:text-[#1a1a1a]"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleRecorder}
            aria-label={recorderOpen ? "收起录制" : "录制"}
            aria-pressed={recorderOpen}
            className={`h-9 rounded-[10px] px-4 text-sm transition-colors duration-150 ${
              recorderOpen
                ? "bg-[#1a1a1a] text-white"
                : "bg-[#f7f7f7] text-[#1a1a1a] hover:bg-[#ececec]"
            }`}
          >
            {recorderOpen ? "收起" : "录制"}
          </button>
          <Link
            href="/setting"
            aria-label="设置"
            className="flex h-9 w-9 items-center justify-center text-[#737373] transition-colors duration-150 hover:text-[#1a1a1a]"
          >
            <SettingsIcon />
          </Link>
        </div>
      </nav>
    </>
  );
}

function HomeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden
    >
      <path d="M4 10.5L12 4L20 10.5" />
      <path d="M6 9.2V19.5H18V9.2" />
    </svg>
  );
}
