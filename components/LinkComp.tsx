// Modified 2026-12-20 for an unofficial MoonBox replica.
// Original work: moayuisuda/two-moons (GPL-3.0).
import Link from "next/link";
import { safeHref } from "@/utils/safeUrl";

export const LinkComponent: React.FC<{
  href: string;
  children: any;
  target?: "string";
}> = ({
  href,
  children,
  target = process.env.NEXT_PUBLIC_BUILD_MODE === "EXPORT" ? "_self" : "_blank",
}) => {
  const safe = safeHref(href);
  if (!safe) {
    return <span className="text-primary">{children}</span>;
  }
  return (
    <Link legacyBehavior href={safe} prefetch>
      <a className="text-primary" target={target} rel="noopener noreferrer">
        {children}
      </a>
    </Link>
  );
};
