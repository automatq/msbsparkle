import type { Ctx } from "@/modules/auth/session";
import { prisma } from "@/modules/db/client";
import { regionWhere } from "@/modules/db/scoped";
import { serviceHue, type Hue } from "@/modules/marketing/hues";
import { suggestCleaners } from "@/modules/scheduling/dispatch";
import {
  addLocalDays,
  dateColumnToLocalDate,
  formatInZone,
  localDateToDateColumn,
  todayIn,
} from "@/modules/shared/dates";
import { formatCents } from "@/modules/shared/money";
import { NOW_DAYS, RANK, count, orderNext, whenFor, type NextItem } from "./next-rules";

/** One visit on the week board. */
export type BoardVisit = {
  id: string;
  hue: Hue;
  hours: number;
  assigned: boolean;
  time: string;
  who: string;
};
export type BoardDay = { date: string; at: Date; visits: BoardVisit[] };

export type Today = {
  visitsToday: number;
  onTheRoad: number;
  unassignedWeek: number;
  toCollectCents: number;
  week: BoardDay[];
  next: NextItem[];
};

/** How many unassigned visits get a suggested cleaner worked out (each is a ranking). */
const SUGGEST = 6;
/** A completed visit is charged automatically after a grace period; nag only after this. */
const UNPAID_AFTER_MS = 3 * 3600_000;
const OPEN = ["PENDING", "CONFIRMED"] as const;

const short = (first: string, last: string) => `${first} ${last.slice(0, 1)}.`;

export async function loadToday(ctx: Ctx, timezone: string): Promise<Today> {
  const scope = regionWhere(ctx);
  const today = todayIn(timezone);
  const tomorrow = addLocalDays(today, 1);
  const horizon = addLocalDays(today, NOW_DAYS);
  const lastDay = addLocalDays(today, 6);
  const day = localDateToDateColumn;
  const unassignedWhere = {
    ...scope,
    scheduledDate: { gte: day(today), lte: day(lastDay) },
    status: { in: [...OPEN] },
    assignments: { none: { status: { in: ["ACCEPTED" as const, "OFFERED" as const] } } },
  };
  const cleanerScope = ctx.isSuperAdmin ? {} : { cleaner: { homeRegionId: { in: ctx.regionIds } } };

  const [
    visitsToday,
    onTheRoad,
    unassignedWeek,
    weekJobs,
    unassigned,
    unpaid,
    timeOff,
    applicants,
    lowRatings,
  ] = await Promise.all([
    prisma.job.count({
      where: { ...scope, scheduledDate: day(today), status: { notIn: ["CANCELLED", "SKIPPED"] } },
    }),
    prisma.job.count({ where: { ...scope, status: { in: ["EN_ROUTE", "IN_PROGRESS"] } } }),
    prisma.job.count({ where: unassignedWhere }),
    prisma.job.findMany({
      where: {
        ...scope,
        scheduledDate: { gte: day(today), lte: day(lastDay) },
        status: { notIn: ["CANCELLED", "SKIPPED"] },
      },
      orderBy: [{ scheduledDate: "asc" }, { windowStartLocal: "asc" }],
      take: 600,
      select: {
        id: true,
        scheduledDate: true,
        windowStartLocal: true,
        estimatedMinutes: true,
        service: { select: { slug: true } },
        customer: { select: { firstName: true, lastName: true } },
        assignments: {
          where: { status: { in: ["ACCEPTED", "OFFERED"] } },
          select: { id: true },
        },
      },
    }),
    prisma.job.findMany({
      where: unassignedWhere,
      orderBy: [{ scheduledDate: "asc" }, { windowStartLocal: "asc" }],
      take: 50,
      select: {
        id: true,
        regionId: true,
        scheduledDate: true,
        scheduledStartAt: true,
        timezone: true,
        region: { select: { name: true } },
        service: { select: { slug: true, name: true } },
        customer: { select: { firstName: true, lastName: true } },
        booking: { select: { window: { select: { label: true } } } },
      },
    }),
    prisma.job.findMany({
      where: {
        ...scope,
        status: "COMPLETED",
        OR: [
          { paymentStatus: "FAILED" },
          { paymentStatus: "UNPAID", completedAt: { lt: new Date(Date.now() - UNPAID_AFTER_MS) } },
        ],
      },
      orderBy: { scheduledStartAt: "asc" },
      take: 10,
      select: {
        id: true,
        paymentStatus: true,
        scheduledStartAt: true,
        timezone: true,
        service: { select: { slug: true, name: true } },
        customer: { select: { firstName: true, lastName: true } },
        activeQuote: { select: { totalCents: true } },
      },
    }),
    prisma.timeOff.findMany({
      where: { status: "REQUESTED", ...cleanerScope },
      orderBy: { startsAt: "asc" },
      take: 10,
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        reason: true,
        cleaner: { select: { id: true, firstName: true, lastName: true } },
      },
    }),
    prisma.cleanerApplication.findMany({
      where: {
        status: "NEW",
        ...(ctx.isSuperAdmin ? {} : { regionId: { in: ctx.regionIds } }),
      },
      orderBy: { createdAt: "asc" },
      select: { firstName: true, createdAt: true },
    }),
    prisma.review.findMany({
      where: {
        rating: { lte: 3 },
        createdAt: { gte: new Date(Date.now() - 14 * 24 * 3600_000) },
        job: scope,
      },
      orderBy: { createdAt: "asc" },
      take: 5,
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        customer: { select: { id: true, firstName: true, lastName: true } },
        job: { select: { service: { select: { slug: true, name: true } } } },
      },
    }),
  ]);

  const items: NextItem[] = [];

  // Several visits without a cleaner on the same day, in the same region: assign them all at once.
  const byDay = new Map<string, typeof unassigned>();
  for (const j of unassigned) {
    const key = `${j.regionId}|${dateColumnToLocalDate(j.scheduledDate)}`;
    byDay.set(key, [...(byDay.get(key) ?? []), j]);
  }
  for (const [key, jobs] of byDay) {
    const [regionId, date] = key.split("|");
    if (jobs.length < 2 || date > horizon) continue;
    const dayName =
      date === today
        ? "today"
        : date === tomorrow
          ? "tomorrow"
          : `on ${formatInZone(jobs[0].scheduledStartAt, jobs[0].timezone, "EEEE")}`;
    items.push({
      id: `auto-${key}`,
      when: "now",
      rank: RANK.autoAssign,
      at: jobs[0].scheduledStartAt.getTime() - 1,
      tone: "warning",
      title: `${count(jobs.length, "visit")} ${dayName} in ${jobs[0].region.name}`,
      note: "No cleaner yet.",
      detail: "Each gets its best available match, the same as you would pick.",
      actions: [{ kind: "autoAssign", label: "Assign them all", regionId, date }],
    });
  }

  // Each visit without a cleaner, with the best match worked out for the first few.
  const picks = await Promise.all(
    unassigned.slice(0, SUGGEST).map(async (j) => {
      const ranked = await suggestCleaners(j.id).catch(() => []);
      const pick = ranked.find(
        (r) => r.eligible && !r.warnings.some((w) => w.startsWith("at daily limit")),
      );
      // "available" goes without saying; say why this one, if there is a why.
      return pick && { ...pick, why: pick.reasons.filter((r) => r !== "available") };
    }),
  );
  unassigned.slice(0, SUGGEST).forEach((j, i) => {
    const pick = picks[i];
    const date = dateColumnToLocalDate(j.scheduledDate);
    items.push({
      id: `assign-${j.id}`,
      when: whenFor(date, horizon),
      rank: RANK.assign,
      at: j.scheduledStartAt.getTime(),
      hue: serviceHue(j.service.slug),
      title: `${short(j.customer.firstName, j.customer.lastName)} · ${j.service.name}`,
      note: "No cleaner yet.",
      detail: `${formatInZone(j.scheduledStartAt, j.timezone, "EEE, MMM d")} · ${j.booking.window.label}${pick?.why.length ? `. ${pick.firstName}: ${pick.why.slice(0, 2).join(", ")}` : ""}`,
      tone: "warning",
      href: `/admin/jobs/${j.id}`,
      actions: pick
        ? [
            { kind: "assign", label: `Assign ${pick.firstName}`, jobId: j.id, cleanerId: pick.id },
            { kind: "link", label: "Choose", href: `/admin/jobs/${j.id}` },
          ]
        : [{ kind: "link", label: "Find a cleaner", href: `/admin/jobs/${j.id}` }],
    });
  });
  if (unassignedWeek > SUGGEST) {
    items.push({
      id: "assign-more",
      when: "soon",
      rank: RANK.more,
      at: Number.MAX_SAFE_INTEGER - 1,
      tone: "warning",
      title: `${count(unassignedWeek - SUGGEST, "more visit")} this week`,
      note: "No cleaner yet.",
      detail: "Listed on Jobs, the soonest first.",
      actions: [
        {
          kind: "link",
          label: "Open",
          href: `/admin/jobs?status=CONFIRMED&from=${today}&to=${lastDay}`,
        },
      ],
    });
  }

  // Charges that failed, or didn't happen.
  for (const j of unpaid) {
    const failed = j.paymentStatus === "FAILED";
    items.push({
      id: `charge-${j.id}`,
      when: failed ? "now" : "soon",
      rank: failed ? RANK.chargeFailed : RANK.chargeUnpaid,
      at: j.scheduledStartAt.getTime(),
      hue: serviceHue(j.service.slug),
      tone: failed ? "destructive" : "warning",
      title: `${short(j.customer.firstName, j.customer.lastName)} · ${formatCents(j.activeQuote?.totalCents ?? 0)}`,
      note: failed ? "Charge failed." : "Not charged yet.",
      detail: `${j.service.name} on ${formatInZone(j.scheduledStartAt, j.timezone, "MMM d")}`,
      href: `/admin/jobs/${j.id}`,
      actions: [
        { kind: "charge", label: failed ? "Retry charge" : "Charge now", jobId: j.id },
        { kind: "link", label: "Open", href: `/admin/jobs/${j.id}` },
      ],
    });
  }

  // Time off asked for.
  for (const t of timeOff) {
    const starts = t.startsAt.toISOString().slice(0, 10);
    items.push({
      id: `timeoff-${t.id}`,
      when: whenFor(starts, addLocalDays(today, 7)),
      rank: RANK.timeOff,
      at: t.startsAt.getTime(),
      title: `${t.cleaner.firstName} ${t.cleaner.lastName} asked for time off`,
      detail: `${formatInZone(t.startsAt, timezone, "MMM d")} – ${formatInZone(t.endsAt, timezone, "MMM d")}${t.reason ? ` · ${t.reason}` : ""}`,
      href: `/admin/cleaners/${t.cleaner.id}`,
      actions: [
        {
          kind: "timeOff",
          label: "Approve",
          timeOffId: t.id,
          cleanerId: t.cleaner.id,
          decision: "APPROVED",
        },
        {
          kind: "timeOff",
          label: "Deny",
          timeOffId: t.id,
          cleanerId: t.cleaner.id,
          decision: "DENIED",
        },
      ],
    });
  }

  // People who want to clean for us.
  if (applicants.length) {
    const names = applicants.slice(0, 3).map((a) => a.firstName);
    items.push({
      id: "applicants",
      when: "soon",
      rank: RANK.applicants,
      at: applicants[0].createdAt.getTime(),
      title: `${count(applicants.length, "new applicant")}`,
      detail: `${names.join(", ")}${applicants.length > 3 ? ` and ${applicants.length - 3} more` : ""}`,
      actions: [{ kind: "link", label: "Review", href: "/admin/applications" }],
    });
  }

  // Customers who weren't happy.
  for (const r of lowRatings) {
    items.push({
      id: `rating-${r.id}`,
      when: Date.now() - r.createdAt.getTime() < 2 * 24 * 3600_000 ? "now" : "soon",
      rank: RANK.rating,
      at: r.createdAt.getTime(),
      hue: serviceHue(r.job.service.slug),
      tone: "destructive",
      title: `${short(r.customer.firstName, r.customer.lastName)} · ${r.job.service.name}`,
      note: `Rated it ${r.rating}★.`,
      detail: r.comment
        ? `“${r.comment.slice(0, 90)}${r.comment.length > 90 ? "…" : ""}”`
        : "No comment left. Worth a call.",
      href: `/admin/customers/${r.customer.id}`,
      actions: [{ kind: "link", label: "Open", href: `/admin/customers/${r.customer.id}` }],
    });
  }

  const toCollectCents = unpaid.reduce((s, j) => s + (j.activeQuote?.totalCents ?? 0), 0);

  // The week: one row a day, today first, its visits in the order they start.
  const week: BoardDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = addLocalDays(today, i);
    return { date, at: localDateToDateColumn(date), visits: [] };
  });
  for (const j of weekJobs) {
    const row = week.find((d) => d.date === dateColumnToLocalDate(j.scheduledDate));
    row?.visits.push({
      id: j.id,
      hue: serviceHue(j.service.slug),
      hours: Math.max(1, Math.round(j.estimatedMinutes / 60)),
      assigned: j.assignments.length > 0,
      time: j.windowStartLocal,
      who: j.customer.firstName,
    });
  }

  return {
    visitsToday,
    onTheRoad,
    unassignedWeek,
    toCollectCents,
    week,
    next: orderNext(items),
  };
}
