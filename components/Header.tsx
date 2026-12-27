import { useRouter } from "next/router";
import Link from "next/link";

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

const FOUR_PAGES = new Set([
  "/",
  "/record",
  "/metronome",
  "/tuner",
  "/guitar-practice",
  "/chord",
  "/practice",
]);

export const Header: React.FC = () => {
  const router = useRouter();
  const pageTitle = PAGE_TITLES[router.pathname] ?? "Daily Fret";
  const isCleanPage = FOUR_PAGES.has(router.pathname);

  const navItems = [
    { href: "/", label: "首页" },
    { href: "/guitar-practice", label: "吉他" },
    { href: "/chord", label: "和弦" },
    { href: "/practice", label: "律动" },
    { href: "/record", label: "录制" },
    { href: "/tools", label: "工具" },
    { href: "/setting", label: "设置" },
  ];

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
          isCleanPage ? "px-6" : "px-4"
        }`}
        style={{ height: "var(--app-header-height)" }}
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
        <div className="flex items-center gap-4">
          {router.pathname !== "/" && !isCleanPage && (
            <Link href="/" className="text-sm text-[#1a1a1a] md:hidden">
              首页
            </Link>
          )}
          <nav className="hidden items-center gap-5 md:flex">
            {navItems.map((item) => {
              const active =
                router.pathname === item.href ||
                (item.href === "/tools" &&
                  (router.pathname === "/metronome" ||
                    router.pathname === "/tuner"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-sm ${
                    active ? "font-medium text-[#1a1a1a]" : "text-[#737373]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
};
