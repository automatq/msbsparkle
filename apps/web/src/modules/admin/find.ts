import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Ctx } from "@/modules/auth/session";
import { prisma } from "@/modules/db/client";
import { regionWhere } from "@/modules/db/scoped";
import { serviceHue, type Hue } from "@/modules/marketing/hues";
import { findTerms } from "./find-terms";

export type FoundItem = { id: string; title: string; detail: string; href: string; hue?: Hue };
export type FoundGroup = { label: string; items: FoundItem[] };

const EACH = 5;

const name = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`.trim();
const word = (s: string) => s.charAt(0) + s.slice(1).replaceAll("_", " ").toLowerCase();

/** Every word must be in one of a person's names, their email or their phone. */
function personWhere(terms: string[]) {
  return terms.map((t) => ({
    OR: [
      { firstName: { contains: t, mode: "insensitive" as const } },
      { lastName: { contains: t, mode: "insensitive" as const } },
      { email: { contains: t, mode: "insensitive" as const } },
      { phone: { contains: t } },
    ],
  }));
}

/**
 * What an admin finds by typing: bookings by number or customer, customers, and cleaners. Each
 * search is held to the admin's company and, for a region admin, their regions, as the lists are.
 */
export async function findAll(ctx: Ctx, q: string): Promise<FoundGroup[]> {
  const terms = findTerms(q);
  if (terms.length === 0) return [];

  const bookingWhere: Prisma.BookingWhereInput = {
    organizationId: ctx.orgId,
    ...regionWhere(ctx),
    OR: [
      { bookingNumber: { contains: q.trim().toUpperCase() } },
      { customer: { AND: personWhere(terms) } },
    ],
  };
  const customerWhere: Prisma.CustomerWhereInput = {
    organizationId: ctx.orgId,
    anonymizedAt: null,
    ...(ctx.isSuperAdmin ? {} : { bookings: { some: regionWhere(ctx) } }),
    AND: personWhere(terms),
  };
  const cleanerWhere: Prisma.CleanerWhereInput = {
    organizationId: ctx.orgId,
    ...(ctx.isSuperAdmin
      ? {}
      : {
          OR: [
            { homeRegionId: { in: ctx.regionIds } },
            { regions: { some: { regionId: { in: ctx.regionIds } } } },
          ],
        }),
    AND: personWhere(terms),
  };

  const [bookings, customers, cleaners] = await Promise.all([
    prisma.booking.findMany({
      where: bookingWhere,
      select: {
        id: true,
        bookingNumber: true,
        frequency: true,
        status: true,
        customer: { select: { firstName: true, lastName: true } },
        service: { select: { name: true, slug: true } },
        region: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: EACH,
    }),
    prisma.customer.findMany({
      where: customerWhere,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        _count: { select: { bookings: true } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      take: EACH,
    }),
    prisma.cleaner.findMany({
      where: cleanerWhere,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        status: true,
        homeRegion: { select: { name: true } },
      },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      take: EACH,
    }),
  ]);

  const groups: FoundGroup[] = [
    {
      label: "Bookings",
      items: bookings.map((b) => ({
        id: b.id,
        title: `${b.bookingNumber} · ${name(b.customer)}`,
        detail: [b.service.name, word(b.frequency), b.region.name, word(b.status)].join(" · "),
        href: `/admin/bookings/${b.id}`,
        hue: serviceHue(b.service.slug),
      })),
    },
    {
      label: "Customers",
      items: customers.map((c) => ({
        id: c.id,
        title: name(c),
        detail: `${c.email} · ${c._count.bookings} ${c._count.bookings === 1 ? "booking" : "bookings"}`,
        href: `/admin/customers/${c.id}`,
      })),
    },
    {
      label: "Cleaners",
      items: cleaners.map((c) => ({
        id: c.id,
        title: name(c),
        detail: `${word(c.status)} · ${c.homeRegion.name}`,
        href: `/admin/cleaners/${c.id}`,
      })),
    },
  ];
  return groups.filter((g) => g.items.length > 0);
}
