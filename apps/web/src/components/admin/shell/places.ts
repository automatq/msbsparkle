import { ClipboardList, Settings2, Sun, UsersRound, Wallet, type LucideIcon } from "lucide-react";

/** One page of a place, shown as a tab along its top. */
export type PlacePage = {
  href: string;
  label: string;
  /** Addresses that belong to this page besides `href` and what is under it. */
  also?: string[];
  superAdmin?: boolean;
};

export type Place = {
  key: string;
  label: string;
  icon: LucideIcon;
  pages: PlacePage[];
};

/**
 * Five places instead of eighteen menu entries: what's waiting today, the bookings and their
 * visits, the people who clean, the money, and how the business is set up. Every admin page
 * belongs to exactly one place.
 */
export const PLACES: readonly Place[] = [
  { key: "today", label: "Today", icon: Sun, pages: [{ href: "/admin", label: "Today" }] },
  {
    key: "bookings",
    label: "Bookings",
    icon: ClipboardList,
    pages: [
      { href: "/admin/bookings", label: "Bookings" },
      { href: "/admin/jobs", label: "Visits" },
      { href: "/admin/calendar", label: "Calendar" },
      { href: "/admin/customers", label: "Customers" },
    ],
  },
  {
    key: "team",
    label: "Team",
    icon: UsersRound,
    pages: [
      { href: "/admin/cleaners", label: "Cleaners" },
      { href: "/admin/applications", label: "Applicants" },
    ],
  },
  {
    key: "money",
    label: "Money",
    icon: Wallet,
    pages: [
      { href: "/admin/payments", label: "Payments" },
      { href: "/admin/reports", label: "Reports" },
      { href: "/admin/pricing", label: "Pricing" },
      { href: "/admin/promos", label: "Promos", superAdmin: true },
      { href: "/admin/taxes", label: "Taxes" },
    ],
  },
  {
    key: "settings",
    label: "Settings",
    icon: Settings2,
    pages: [
      { href: "/admin/regions", label: "Regions", also: ["/admin/cities"] },
      { href: "/admin/catalog", label: "Catalog", superAdmin: true },
      { href: "/admin/settings/team", label: "Admins", superAdmin: true },
      { href: "/admin/settings/embed", label: "Website widget" },
      { href: "/admin/settings/webhooks", label: "Webhooks", superAdmin: true },
      { href: "/admin/settings/api-keys", label: "API keys", superAdmin: true },
      { href: "/admin/settings/security", label: "Security" },
    ],
  },
];

const under = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

function pageMatches(pathname: string, page: PlacePage) {
  // Today is the root of the admin, so only the root itself is Today.
  if (page.href === "/admin") return pathname === "/admin";
  return [page.href, ...(page.also ?? [])].some((href) => under(pathname, href));
}

/** The pages of a place that this admin may open. */
export function pagesOf(place: Place, isSuperAdmin: boolean): PlacePage[] {
  return place.pages.filter((p) => !p.superAdmin || isSuperAdmin);
}

/** The places this admin has at least one page in, each going to its first page. */
export function placesFor(isSuperAdmin: boolean): (Place & { href: string })[] {
  return PLACES.flatMap((place) => {
    const first = pagesOf(place, isSuperAdmin)[0];
    return first ? [{ ...place, href: first.href }] : [];
  });
}

/** Where an address is: its place and its page, or nothing outside the admin. */
export function locate(pathname: string): { place: Place; page: PlacePage } | null {
  for (const place of PLACES) {
    const page = place.pages.find((p) => pageMatches(pathname, p));
    if (page) return { place, page };
  }
  return null;
}

/** Something new that can be made from anywhere. */
export type Making = { href: string; label: string; superAdmin?: boolean };

export const MAKINGS: readonly Making[] = [
  { href: "/admin/bookings/new", label: "Booking" },
  { href: "/admin/cleaners/new", label: "Cleaner" },
  { href: "/admin/regions/new", label: "Region", superAdmin: true },
];

export function makingsFor(isSuperAdmin: boolean): Making[] {
  return MAKINGS.filter((m) => !m.superAdmin || isSuperAdmin);
}
