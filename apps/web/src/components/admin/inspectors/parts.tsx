import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { StatusPill } from "@/components/admin/mantine/status-badge";
import { locale } from "@/modules/shared/country";
import { formatInZone, type LocalDate } from "@/modules/shared/dates";
import { formatCents } from "@/modules/shared/money";
import { Inspector } from "../shell/inspector";

/** Pieces every panel beside a list is made of, so they read the same. */

export const FREQUENCY: Record<string, string> = {
  ONE_TIME: "One-time",
  WEEKLY: "Weekly",
  BIWEEKLY: "Every 2 weeks",
  EVERY_4_WEEKS: "Every 4 weeks",
};

/** Visits that can still happen; the rest are history. */
export const OPEN_VISIT = ["PENDING", "CONFIRMED", "ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] as const;

/** "Fri, Dec 18", for a day without a time. */
export const dayLabel = (d: LocalDate) =>
  new Date(`${d}T12:00:00`).toLocaleDateString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

/** One day, or the first and last of a run of days. */
export const daysLabel = (from: LocalDate, to: LocalDate) =>
  from === to ? dayLabel(from) : `${dayLabel(from)} – ${dayLabel(to)}`;

/** What a cleaner earns: a share of each visit, by the hour, or a flat amount a visit. */
export function payLabel(c: {
  payType: string;
  payRateCents: number | null;
  payPercentBps: number | null;
}) {
  if (c.payType === "PERCENT_OF_JOB") return `${(c.payPercentBps ?? 0) / 100}%`;
  return `${formatCents(c.payRateCents ?? 0)}/${c.payType === "HOURLY" ? "h" : "job"}`;
}

type Address = { line1: string; line2?: string | null; city: string; postalCode: string };

export const addressLine = (a: Address) =>
  `${a.line1}${a.line2 ? `, ${a.line2}` : ""}, ${a.city} ${a.postalCode}`;

/** The top of a panel: a small line about it, its name, one more line, how to reach them, then its status. */
export function Head({
  kicker,
  title,
  sub,
  contact,
  children,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  contact?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-5 pr-10">
      {kicker ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">{kicker}</p>
      ) : null}
      <h2 className="wide mt-1.5 text-xl font-semibold">{title}</h2>
      {sub ? <p className="text-sm text-muted-foreground">{sub}</p> : null}
      {contact}
      {children ? <div className="mt-2.5 flex flex-wrap gap-1.5">{children}</div> : null}
    </header>
  );
}

/** Phone and email, each one press from calling or writing. */
export function Contact({ phone, email }: { phone?: string | null; email?: string | null }) {
  if (!phone && !email) return null;
  return (
    <p className="mt-1 flex flex-wrap gap-x-3 text-sm">
      {phone ? (
        <a href={`tel:${phone}`} className="hover:underline">
          {phone}
        </a>
      ) : null}
      {email ? (
        <a href={`mailto:${email}`} className="truncate hover:underline">
          {email}
        </a>
      ) : null}
    </p>
  );
}

/** A note someone left (entry instructions, the customer's wishes), set apart from the facts. */
export function Note({ children }: { children: ReactNode }) {
  return <p className="mt-2 rounded-xl bg-background/60 px-3 py-2 text-sm">{children}</p>;
}

export type VisitLine = {
  id: string;
  scheduledStartAt: Date;
  timezone: string;
  windowStartLocal: string;
  status: string;
  /** Who cleans, or (in a cleaner's panel) whose home; null shows that nobody cleans yet. */
  detail: string | null;
};

/** A few visits, soonest first: when, who, and how it stands. Each opens the whole visit. */
export function VisitLines({ visits, empty }: { visits: VisitLine[]; empty: string }) {
  if (visits.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2.5">
      {visits.map((v) => (
        <li key={v.id} className="flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0">
            <Link href={`/admin/jobs/${v.id}`} className="font-medium hover:underline">
              {formatInZone(v.scheduledStartAt, v.timezone, "EEE, MMM d")} · {v.windowStartLocal}
            </Link>
            <span
              className={
                v.detail
                  ? "block truncate text-xs text-muted-foreground"
                  : "block text-xs font-medium text-warning"
              }
            >
              {v.detail ?? "Nobody yet"}
            </span>
          </span>
          <StatusPill status={v.status} />
        </li>
      ))}
    </ul>
  );
}

/** The way to everything the panel leaves out. */
export function FullLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      data-testid="inspector-full"
      className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
    >
      {children}
      <ArrowRight className="size-4" aria-hidden />
    </Link>
  );
}

/** What was opened is gone, or isn't this admin's to see. */
export function Gone({
  id,
  label,
  closeHref,
  children,
}: {
  id: string;
  label: string;
  closeHref: string;
  children: ReactNode;
}) {
  return (
    <Inspector id={id} label={label} closeHref={closeHref}>
      <p className="pr-10 text-sm text-muted-foreground">{children}</p>
    </Inspector>
  );
}
