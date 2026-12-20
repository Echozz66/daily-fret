import Link from "next/link";
import { useRouter } from "next/router";

const ITEMS = [
  { href: "/today", label: "今日" },
  { href: "/calendar", label: "日历" },
  { href: "/today?record=video", label: "录像" },
  { href: "/today?record=audio", label: "录音" },
  { href: "/metronome", label: "节拍" },
  { href: "/tuner", label: "调音" },
] as const;

const PATHS = new Set(["/today", "/calendar", "/metronome", "/tuner"]);

export function PracticeRail() {
  const router = useRouter();
  if (!PATHS.has(router.pathname)) return null;

  return (
    <nav
      className="mx-auto hidden max-w-5xl gap-2 px-6 pt-4 md:flex"
      aria-label="练习"
    >
      {ITEMS.map((item) => {
        const active = item.href === router.pathname;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex h-9 items-center rounded-md border px-3 text-sm ${
              active && !item.href.includes("?")
                ? "border-[#f54e00] bg-[#f7f7f4] text-[#26251e]"
                : "border-[#e6e5e0] bg-[#f2f1ed] text-[#8a8880]"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
