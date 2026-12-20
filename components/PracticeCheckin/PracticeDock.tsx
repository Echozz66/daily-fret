import Link from "next/link";
import { useRouter } from "next/router";

const ITEMS = [
  { href: "/today", label: "今日", match: (path: string) => path === "/today" },
  {
    href: "/calendar",
    label: "日历",
    match: (path: string) => path === "/calendar",
  },
  {
    href: "/today?record=1",
    label: "录制",
    match: () => false,
  },
  {
    href: "/metronome",
    label: "节拍",
    match: (path: string) => path === "/metronome",
  },
  { href: "/tuner", label: "调音", match: (path: string) => path === "/tuner" },
] as const;

export function PracticeDock() {
  const router = useRouter();
  const path = router.pathname;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 backdrop-blur md:hidden"
      style={{ paddingBottom: "var(--safe-area-inset-bottom, 0px)" }}
      aria-label="练习"
    >
      <div className="grid grid-cols-5">
        {ITEMS.map((item) => {
          const active = item.match(path);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex h-14 items-center justify-center text-sm ${
                active ? "font-semibold text-stone-900" : "text-stone-500"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
