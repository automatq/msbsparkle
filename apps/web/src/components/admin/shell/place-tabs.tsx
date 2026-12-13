"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import { locate, pagesOf } from "./places";

/** The pages of the place this is, along its top. Nothing for a place of one page. */
export function PlaceTabs({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const here = locate(usePathname());
  if (!here) return null;
  const pages = pagesOf(here.place, isSuperAdmin);
  if (pages.length < 2) return null;
  return (
    <nav aria-label={here.place.label} className="-mx-1 mb-6 overflow-x-auto px-1 pb-1">
      <ul className="flex w-max items-center gap-1">
        {pages.map((page) => {
          const active = page.href === here.page.href;
          return (
            <li key={page.href}>
              <Link
                href={page.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center rounded-full px-4 text-sm font-medium transition-colors",
                  active
                    ? "bg-well-strong text-foreground"
                    : "text-muted-foreground hover:bg-well hover:text-foreground",
                )}
              >
                {page.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
