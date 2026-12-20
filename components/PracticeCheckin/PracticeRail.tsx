import Link from "next/link";
import { useRouter } from "next/router";

const ITEMS = [
  { href: "/", label: "首页" },
  { href: "/record", label: "录制" },
  { href: "/tools", label: "节拍调音" },
] as const;

const PATHS = new Set(["/", "/record", "/tools", "/metronome", "/tuner"]);

export function PracticeRail() {
  const router = useRouter();
  if (!PATHS.has(router.pathname)) return null;

  return (
    <nav
      className="mx-auto hidden max-w-5xl gap-2 px-6 pt-4 md:flex"
      aria-label="练习"
    >
      {ITEMS.map((item) => {
        const active =
          item.href === router.pathname ||
          (item.href === "/tools" &&
            (router.pathname === "/metronome" || router.pathname === "/tuner"));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex h-9 items-center rounded-md border px-3 text-sm ${
              active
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
