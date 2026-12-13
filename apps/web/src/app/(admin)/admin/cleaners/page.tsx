import Link from "next/link";
import { Suspense } from "react";
import { CleanerInspector } from "@/components/admin/inspectors/cleaner-inspector";
import { payLabel } from "@/components/admin/inspectors/parts";
import { InspectorLoading, WithInspector } from "@/components/admin/shell/inspector";
import { PendingTimeOff } from "@/components/admin/time-off-panel";
import { StatusBadge } from "@/components/admin/ui";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { hrefWith, param } from "@/modules/admin/list-params";
import { requireRole } from "@/modules/auth/session";
import { prisma } from "@/modules/db/client";
import { pendingTimeOff, timeOffDays } from "@/modules/scheduling/time-off";
import { todayIn, localDateToDateColumn, addLocalDays } from "@/modules/shared/dates";
import { timezone } from "@/modules/shared/country";

export const dynamic = "force-dynamic";

export default async function CleanersPage({ searchParams }: PageProps<"/admin/cleaners">) {
  const ctx = await requireRole("/admin/login", "SUPER_ADMIN", "REGION_ADMIN");
  const p = await searchParams;
  // A cleaner opened beside the list; the list then keeps only what tells the rows apart.
  const openId = param(p, "open");
  const compact = openId !== "";
  const openHref = (id: string) => hrefWith("/admin/cleaners", p, { open: id });
  const today = todayIn(timezone);
  const cleaners = await prisma.cleaner.findMany({
    where: {
      organizationId: ctx.orgId,
      ...(ctx.isSuperAdmin
        ? {}
        : {
            OR: [
              { homeRegionId: { in: ctx.regionIds } },
              { regions: { some: { regionId: { in: ctx.regionIds } } } },
            ],
          }),
    },
    include: {
      homeRegion: true,
      _count: {
        select: {
          assignments: {
            where: {
              status: "ACCEPTED",
              job: {
                scheduledDate: {
                  gte: localDateToDateColumn(today),
                  lte: localDateToDateColumn(addLocalDays(today, 7)),
                },
                status: { in: ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] },
              },
            },
          },
        },
      },
    },
    orderBy: [{ status: "asc" }, { firstName: "asc" }],
  });
  const requests = await pendingTimeOff(ctx);
  const list = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Cleaners</h1>
        <Link href="/admin/cleaners/new" className={buttonVariants({ size: "sm" })}>
          Add cleaner
        </Link>
      </div>
      <PendingTimeOff
        rows={requests.map((t) => ({
          id: t.id,
          ...timeOffDays(t),
          reason: t.reason,
          status: t.status,
          cleaner: { id: t.cleaner.id, name: `${t.cleaner.firstName} ${t.cleaner.lastName}` },
        }))}
      />
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            {compact ? null : <TableHead>Home region</TableHead>}
            <TableHead>Status</TableHead>
            {compact ? null : <TableHead>Background</TableHead>}
            {compact ? null : <TableHead>Pay</TableHead>}
            <TableHead>Jobs next 7d</TableHead>
            {compact ? null : <TableHead>Rating</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {cleaners.map((c) => (
            <TableRow
              key={c.id}
              aria-current={c.id === openId ? "true" : undefined}
              className="aria-current:bg-well-strong!"
            >
              <TableCell>
                <Link href={openHref(c.id)} scroll={false} className="font-medium hover:underline">
                  {c.firstName} {c.lastName}
                </Link>
                <div className="text-xs text-muted-foreground">{c.phone}</div>
              </TableCell>
              {compact ? null : <TableCell>{c.homeRegion.name}</TableCell>}
              <TableCell>
                <StatusBadge status={c.status} />
              </TableCell>
              {compact ? null : <TableCell>{c.backgroundCheckStatus}</TableCell>}
              {compact ? null : <TableCell>{payLabel(c)}</TableCell>}
              <TableCell>{c._count.assignments}</TableCell>
              {compact ? null : (
                <TableCell>
                  {c.ratingAvg ? `${c.ratingAvg.toString()} (${c.ratingCount})` : "—"}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  const closeHref = hrefWith("/admin/cleaners", p, { open: null });
  return (
    <WithInspector
      inspector={
        openId ? (
          <Suspense key={openId} fallback={<InspectorLoading closeHref={closeHref} />}>
            <CleanerInspector ctx={ctx} id={openId} closeHref={closeHref} />
          </Suspense>
        ) : null
      }
    >
      {list}
    </WithInspector>
  );
}
