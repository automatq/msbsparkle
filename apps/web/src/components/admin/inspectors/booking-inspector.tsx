import Link from "next/link";
import { StatusPill } from "@/components/admin/mantine/status-badge";
import type { Ctx } from "@/modules/auth/session";
import { prisma } from "@/modules/db/client";
import { regionWhere } from "@/modules/db/scoped";
import { serviceHue } from "@/modules/marketing/hues";
import { timezone } from "@/modules/shared/country";
import { dateColumnToLocalDate, localDateToDateColumn, todayIn } from "@/modules/shared/dates";
import { formatCents } from "@/modules/shared/money";
import { Fact, Facts, Inspector, Section } from "../shell/inspector";
import { ResumeButton } from "./booking-actions";
import {
  addressLine,
  Contact,
  daysLabel,
  FREQUENCY,
  FullLink,
  Gone,
  Head,
  Note,
  OPEN_VISIT,
  VisitLines,
} from "./parts";

/** How many of the booking's next visits the panel shows; the whole booking has them all. */
const NEXT = 4;

/**
 * One booking beside the list of bookings: what it is and how often, its next visits and who
 * cleans them, whose home, and how it's paid. A paused series resumes with one press; pausing
 * and cancelling stay on the whole booking, where there's room to say when and why.
 */
export async function BookingInspector({
  ctx,
  id,
  closeHref,
}: {
  ctx: Ctx;
  id: string;
  closeHref: string;
}) {
  const b = await prisma.booking.findFirst({
    where: { id, organizationId: ctx.orgId, ...regionWhere(ctx) },
    include: {
      customer: true,
      service: true,
      region: true,
      window: true,
      address: true,
      paymentMethod: true,
      promoCode: true,
      _count: { select: { jobs: true } },
    },
  });
  if (!b)
    return (
      <Gone id={id} label="Booking" closeHref={closeHref}>
        This booking isn&apos;t in your list any more.
      </Gone>
    );

  const next = await prisma.job.findMany({
    where: {
      bookingId: b.id,
      status: { in: [...OPEN_VISIT] },
      scheduledDate: { gte: localDateToDateColumn(todayIn(timezone)) },
    },
    include: {
      activeQuote: true,
      assignments: {
        where: { status: { in: ["ACCEPTED", "OFFERED"] } },
        include: { cleaner: { select: { firstName: true } } },
      },
    },
    orderBy: { scheduledStartAt: "asc" },
    take: NEXT,
  });

  const recurring = b.frequency !== "ONE_TIME";
  const paused = b.status === "PAUSED";
  const homeNotes = [b.address.entryInstructions, b.customerNotes].filter(Boolean);
  const price = next[0]?.activeQuote?.totalCents;

  return (
    <Inspector id={b.id} label={`Booking ${b.bookingNumber}`} closeHref={closeHref}>
      <Head
        kicker={
          <>
            <span data-hue={serviceHue(b.service.slug)} className="h-3 w-1 rounded-sm bg-hue" />
            {b.service.name} · <span className="font-mono">{b.bookingNumber}</span>
          </>
        }
        title={`${b.customer.firstName} ${b.customer.lastName}`}
        sub={`${FREQUENCY[b.frequency]} · ${b.window.label} · ${b.region.name}`}
      >
        <span data-testid="inspector-status" data-status={b.status}>
          <StatusPill status={b.status} />
        </span>
      </Head>

      {paused && recurring ? (
        <div className="mb-5">
          {b.pausedFrom && b.pausedUntil ? (
            <p className="mb-2 text-sm text-muted-foreground">
              Paused{" "}
              {daysLabel(dateColumnToLocalDate(b.pausedFrom), dateColumnToLocalDate(b.pausedUntil))}
            </p>
          ) : null}
          <ResumeButton bookingId={b.id} />
        </div>
      ) : null}

      <Section
        title="Coming up"
        aside={
          b._count.jobs > next.length ? (
            <span className="text-xs text-muted-foreground">{b._count.jobs} visits in all</span>
          ) : null
        }
      >
        <VisitLines
          visits={next.map((j) => ({
            ...j,
            detail: j.assignments.map((a) => a.cleaner.firstName).join(", ") || null,
          }))}
          empty={paused ? "Nothing while it's paused." : "Nothing coming up."}
        />
      </Section>

      <Section title="Home">
        <p className="text-sm">
          <Link href={`/admin/customers/${b.customerId}`} className="font-medium hover:underline">
            {b.customer.firstName} {b.customer.lastName}
          </Link>
        </p>
        <p className="text-sm text-muted-foreground">{addressLine(b.address)}</p>
        <Contact phone={b.customer.phone} email={b.customer.email} />
        {homeNotes.length ? <Note>{homeNotes.join(" · ")}</Note> : null}
      </Section>

      <Section title="The clean">
        <Facts>
          <Fact label="Rooms">
            {b.bedrooms} bed · {Number(b.bathrooms)} bath
            {b.sqft ? ` · ${b.sqft} sq ft` : ""}
          </Fact>
          {price !== undefined ? <Fact label="Next visit">{formatCents(price)}</Fact> : null}
          <Fact label="Card">
            {b.paymentMethod ? (
              `${b.paymentMethod.brand} •••• ${b.paymentMethod.last4}`
            ) : (
              <span className="font-medium text-warning">None on file</span>
            )}
          </Fact>
          {b.promoCode ? <Fact label="Promo">{b.promoCode.code}</Fact> : null}
        </Facts>
      </Section>

      {b.internalNotes ? (
        <Section title="Notes">
          <p className="text-sm whitespace-pre-line">{b.internalNotes}</p>
        </Section>
      ) : null}

      <FullLink href={`/admin/bookings/${b.id}`}>Open the whole booking</FullLink>
    </Inspector>
  );
}
