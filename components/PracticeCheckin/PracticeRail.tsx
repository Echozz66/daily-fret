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
            className={`flex h-10 items-center rounded-full px-4 text-sm ${
              active && !item.href.includes("?")
                ? "bg-stone-900 text-white"
                : "bg-stone-100 text-stone-700"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
