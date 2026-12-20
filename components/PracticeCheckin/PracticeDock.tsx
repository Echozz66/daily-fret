import Link from "next/link";
import { useRouter } from "next/router";

const ITEMS = [
  { href: "/", label: "首页", match: (path: string) => path === "/" },
  {
    href: "/practice",
    label: "练习",
    match: (path: string) =>
      path === "/practice" || path === "/guitar-practice" || path === "/chord",
  },
  {
    href: "/record",
    label: "录制",
    match: (path: string) => path === "/record",
  },
  {
    href: "/tools",
    label: "工具",
    match: (path: string) =>
      path === "/tools" || path === "/metronome" || path === "/tuner",
  },
] as const;

export function PracticeDock() {
  const router = useRouter();
  const path = router.pathname;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e6e5e0] bg-[#f7f7f4]/95 backdrop-blur md:hidden"
      style={{ paddingBottom: "var(--safe-area-inset-bottom, 0px)" }}
      aria-label="练习"
    >
      <div className="grid grid-cols-4">
        {ITEMS.map((item) => {
          const active = item.match(path);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex h-14 items-center justify-center text-sm ${
                active ? "text-[#26251e]" : "text-[#8a8880]"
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
