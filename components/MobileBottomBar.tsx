import Link from "next/link";
import { useRouter } from "next/router";

const ITEMS = [
  {
    href: "/",
    label: "首页",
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
        <path d="M4 10.5L12 4L20 10.5" />
        <path d="M6 9.2V19.5H18V9.2" />
      </svg>
    ),
  },
  {
    href: "/record",
    label: "录制",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        className="h-5 w-5"
        aria-hidden
      >
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="3.5" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    href: "/metronome",
    label: "节拍器",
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
        <path d="M8 20L10.6 4.5H13.4L16 20H8Z" />
        <path d="M12 16L15.2 9.5" />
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

// 手机端底部导航：首页 / 录制 / 节拍器 / 调音器，当前页高亮。
export function MobileBottomBar() {
  const router = useRouter();
  return (
    <nav
      aria-label="底部工具栏"
      className="fixed bottom-0 left-0 right-0 z-20 grid h-[62px] grid-cols-4 items-center border-t border-[#ececec] bg-white pb-1 md:hidden"
      style={{
        paddingBottom: "calc(4px + var(--safe-area-inset-bottom, 0px))",
      }}
    >
      {ITEMS.map((item) => {
        const active = router.pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] ${
              active ? "font-medium text-[#1a1a1a]" : "text-[#737373]"
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
