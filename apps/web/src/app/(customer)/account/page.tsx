import Link from "next/link";
import { CancelVisitButton, RatePanel, ReschedulePanel } from "@/components/customer/panels";
import { RoomStrip, homeBlocks } from "@/components/marketing/room-strip";
import { DateMark } from "@/components/portal/date-mark";
import { buttonVariants } from "@/components/ui/button";
import { StatusWord } from "@/components/ui/status-word";
import { requireRole } from "@/modules/auth/session";
import { isLateCancel, lateCancelFeeCents } from "@/modules/bookings/cancel";
import { customerForCtx } from "@/modules/customer/queries";
import { prisma } from "@/modules/db/client";
import { serviceHue } from "@/modules/marketing/hues";
import { formatInZone } from "@/modules/shared/dates";
import { formatCents } from "@/modules/shared/money";

export const dynamic = "force-dynamic";

const FREQ: Record<string, string> = {
  ONE_TIME: "One-time",
  WEEKLY: "Weekly",
  BIWEEKLY: "Every 2 weeks",
  EVERY_4_WEEKS: "Every 4 weeks",
};

export default async function AccountHome() {
  const ctx = await requireRole("/login");
  const customer = await customerForCtx(ctx);
  const jobs = await prisma.job.findMany({
    where: { customerId: customer.id, status: { notIn: ["CANCELLED", "SKIPPED"] } },
    include: {
      booking: { include: { service: true, window: true, address: true } },
      region: true,
      activeQuote: true,
      review: true,
      assignments: { where: { status: "ACCEPTED" }, include: { cleaner: true } },
    },
    orderBy: { scheduledStartAt: "asc" },
  });
  const { upcoming, past } = splitVisits(jobs);
  const series = await prisma.booking.findMany({
    where: {
      customerId: customer.id,
      status: { in: ["ACTIVE", "PAUSED"] },
      frequency: { not: "ONE_TIME" },
    },
    include: { service: true, window: true },
  });

  const next = upcoming[0];

  return (
    <div className="space-y-20">
      <section>
        <h1 className="max-w-4xl text-4xl font-semibold sm:text-5xl">
          Hi {customer.firstName}.{" "}
          {next ? (
            <span className="text-muted-foreground">
              Your next clean is{" "}
              {formatInZone(next.scheduledStartAt, next.timezone, "EEEE, MMMM d")},{" "}
              {next.booking.window.label}.
            </span>
          ) : (
            <span className="text-muted-foreground">Nothing is booked yet.</span>
          )}
        </h1>
      </section>

      {series.length ? (
        <section>
          <h2 className="text-2xl font-semibold">Your plans</h2>
          <ul className="mt-5 border-t border-foreground">
            {series.map((b) => (
              <li
                key={b.id}
                data-hue={serviceHue(b.service.slug)}
                className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b py-4"
              >
                <span className="h-9 w-2 shrink-0 rounded-full bg-hue" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="wide text-lg font-semibold">{b.service.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {FREQ[b.frequency]} · {b.window.label}
                  </p>
                </div>
                <StatusWord status={b.status} />
                <Link
                  href={`/account/bookings/${b.id}`}
                  className={buttonVariants({ variant: "secondary" })}
                >
                  Manage plan
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h2 className="text-2xl font-semibold">Upcoming visits</h2>
        {upcoming.length === 0 ? (
          <p className="mt-5 border-t border-foreground pt-5 text-muted-foreground">
            No upcoming visits.{" "}
            <Link href="/account/rebook" className="text-foreground underline underline-offset-4">
              Book one
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-5 border-t border-foreground">
            {upcoming.map((j) => {
              const late = isLateCancel(j, j.region);
              const fee = lateCancelFeeCents(j.region, j.activeQuote?.totalCents ?? 0);
              const recurring = j.booking.frequency !== "ONE_TIME";
              const tracking = j.assignments.find((a) => a.trackingToken)?.trackingToken;
              return (
                <li
                  key={j.id}
                  data-hue={serviceHue(j.booking.service.slug)}
                  className="border-b py-6"
                  data-testid={`visit-${j.id}`}
                >
                  <div className="grid grid-cols-[4.5rem_1fr_auto] gap-x-5 gap-y-4 md:grid-cols-[5.5rem_1fr_10rem_auto] md:items-center">
                    <DateMark at={j.scheduledStartAt} timezone={j.timezone} />
                    <div className="min-w-0">
                      <p className="wide text-xl font-semibold">
                        {j.booking.service.name}
                        {j.isFirstCleanUpgrade ? " · first-clean upgrade" : ""}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {j.booking.window.label} · {j.booking.address.line1}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {j.assignments.length
                          ? `Cleaner: ${j.assignments.map((a) => a.cleaner.firstName).join(", ")}`
                          : "Cleaner assigned closer to the date"}{" "}
                        ·{" "}
                        <Link
                          href={`/account/bookings/${j.bookingId}`}
                          className="narrow underline underline-offset-4"
                        >
                          {j.booking.bookingNumber}
                        </Link>
                      </p>
                    </div>
                    <RoomStrip
                      hue={serviceHue(j.booking.service.slug)}
                      blocks={homeBlocks({
                        bedrooms: j.booking.bedrooms,
                        bathrooms: Number(j.booking.bathrooms),
                      })}
                      size="sm"
                      className="col-span-3 h-9 md:col-span-1"
                      decorative
                    />
                    <div className="col-start-3 row-start-1 text-right md:col-start-auto md:row-start-auto">
                      <p className="wide text-xl font-semibold">
                        {formatCents(j.activeQuote?.totalCents ?? 0)}
                      </p>
                      <StatusWord status={j.status} />
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2 md:pl-[6.75rem]">
                    {j.status === "EN_ROUTE" && tracking ? (
                      <Link href={`/track/${tracking}`} className={buttonVariants()}>
                        Track your cleaner
                      </Link>
                    ) : null}
                    {["PENDING", "CONFIRMED", "ASSIGNED"].includes(j.status) ? (
                      <ReschedulePanel jobId={j.id} late={late} feeCents={fee} />
                    ) : null}
                    {["PENDING", "CONFIRMED", "ASSIGNED", "EN_ROUTE"].includes(j.status) ? (
                      <CancelVisitButton
                        jobId={j.id}
                        late={late}
                        feeCents={fee}
                        recurring={recurring}
                      />
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-2xl font-semibold">Past visits</h2>
        {past.length === 0 ? (
          <p className="mt-5 border-t border-foreground pt-5 text-muted-foreground">
            No past visits yet.
          </p>
        ) : (
          <ul className="mt-5 border-t border-foreground">
            {past.map((j) => (
              <li
                key={j.id}
                data-hue={serviceHue(j.booking.service.slug)}
                className="border-b py-4"
                data-testid={`visit-${j.id}`}
              >
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <span className="h-9 w-2 shrink-0 rounded-full bg-hue" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {formatInZone(j.scheduledStartAt, j.timezone, "EEEE, MMMM d")} ·{" "}
                      {j.booking.service.name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {j.assignments.map((a) => a.cleaner.firstName).join(", ") || "—"} ·{" "}
                      <span className="narrow">{j.booking.bookingNumber}</span>
                      {j.review ? ` · you rated ${"★".repeat(j.review.rating)}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">
                      {formatCents((j.activeQuote?.totalCents ?? 0) + j.tipCents)}
                    </p>
                    <StatusWord status={j.paymentStatus === "PAID" ? "PAID" : j.status} />
                  </div>
                </div>
                {j.status === "COMPLETED" && !j.review ? (
                  <div className="mt-4 sm:pl-7">
                    <RatePanel
                      jobId={j.id}
                      cleanerName={j.assignments[0]?.cleaner.firstName ?? null}
                    />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function splitVisits<T extends { status: string; scheduledEndAt: Date }>(
  jobs: T[],
): { upcoming: T[]; past: T[] } {
  const now = Date.now();
  const upcoming = jobs.filter(
    (j) =>
      !["COMPLETED", "NO_SHOW"].includes(j.status) &&
      j.scheduledEndAt.getTime() >= now - 6 * 3600_000,
  );
  const past = jobs
    .filter((j) => !upcoming.includes(j))
    .reverse()
    .slice(0, 12);
  return { upcoming, past };
}
