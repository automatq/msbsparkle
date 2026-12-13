"use client";

import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";

export type BarLink = {
  href: string;
  label: string;
  /** Tailwind display classes: from which width the link shows ("flex", "hidden sm:flex"). */
  from?: string;
  /** Active only on this exact path, not on the paths under it (e.g. /account). */
  exact?: boolean;
};

/**
 * The bar along the bottom of a page, dark in both themes (--bar): the mark leads home, the links
 * lead everywhere else, and the pill at the end is the one thing to do here. The public site, the
 * customer's account and the cleaner's pages each have one.
 */
export function Bar({
  label,
  home = "/",
  links,
  action,
}: {
  label: string;
  home?: string;
  links: BarLink[];
  /** The one thing to do here. `compact`: a round + on a phone, its label from sm up. */
  action?: { href: string; label: string; compact?: boolean };
}) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={label}
      className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-fit items-center gap-1 overflow-x-auto rounded-full bg-bar p-1.5 text-bar-foreground shadow-lift sm:bottom-5"
    >
      <Link
        href={home}
        aria-label="Home"
        className={cn(
          "flex h-11 shrink-0 items-center gap-0.5 rounded-full px-4",
          pathname === home && !links.some((l) => l.href === home) && "bg-bar-raised",
        )}
      >
        <span data-hue="lagoon" className="h-4 w-1.5 rounded-[3px] bg-hue" />
        <span data-hue="cobalt" className="h-4 w-1.5 rounded-[3px] bg-hue" />
        <span data-hue="marigold" className="h-4 w-1.5 rounded-[3px] bg-hue" />
      </Link>
      {links.map((l) => {
        const active = pathname === l.href || (!l.exact && pathname.startsWith(`${l.href}/`));
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium transition-colors",
              l.from ?? "flex",
              active
                ? "bg-bar-raised text-bar-foreground"
                : "text-bar-muted hover:text-bar-foreground",
            )}
          >
            {l.label}
          </Link>
        );
      })}
      {action ? (
        <Link
          href={action.href}
          aria-label={action.label}
          className={cn(
            "ml-1 flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-bar-foreground text-sm font-semibold text-bar transition-[opacity,transform] hover:opacity-90 active:scale-[0.97] motion-reduce:active:scale-100",
            action.compact ? "w-11 sm:w-auto sm:px-5" : "px-5",
          )}
        >
          <span className={cn(action.compact && "hidden sm:inline")}>{action.label}</span>
          {action.compact ? <Plus className="size-5 sm:hidden" aria-hidden /> : null}
          <ArrowRight className={cn("size-4", action.compact && "hidden sm:block")} aria-hidden />
        </Link>
      ) : null}
    </nav>
  );
}

const SITE: BarLink[] = [
  { href: "/services", label: "Services" },
  { href: "/locations", label: "Locations", from: "hidden sm:flex" },
  { href: "/reviews", label: "Reviews", from: "hidden md:flex" },
  { href: "/faq", label: "Questions", from: "hidden md:flex" },
  { href: "/careers", label: "Careers", from: "hidden md:flex" },
];

/** The public site's bar: it ends in booking. */
export function SiteBar() {
  return <Bar label="Site" links={SITE} action={{ href: "/book", label: "Book online" }} />;
}
