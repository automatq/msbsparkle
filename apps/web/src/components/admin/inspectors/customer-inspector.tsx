import Link from "next/link";
import { StatusPill } from "@/components/admin/mantine/status-badge";
import type { Ctx } from "@/modules/auth/session";
import { prisma } from "@/modules/db/client";
import { regionWhere } from "@/modules/db/scoped";
import { locale, timezone } from "@/modules/shared/country";
import { localDateToDateColumn, todayIn } from "@/modules/shared/dates";
import { Fact, Facts, Inspector, Section } from "../shell/inspector";
import {
  addressLine,
  Contact,
  FREQUENCY,
  FullLink,
  Gone,
  Head,
  Note,
  OPEN_VISIT,
  VisitLines,
} from "./parts";

/** How many of the customer's next visits the panel shows. */
const NEXT = 3;

/**
 * One customer beside the list of customers: how to reach them, what's coming up and who cleans
 * it, what they've booked, their home, and whether they can be charged.
 */
export async function CustomerInspector({
  ctx,
  id,
  closeHref,
}: {
  ctx: Ctx;
  id: string;
  closeHref: string;
}) {
  const inRegion = regionWhere(ctx);
  const c = await prisma.customer.findFirst({
    // A region admin sees a customer only while they have a booking in one of the admin's regions.
    where: {
      id,
      organizationId: ctx.orgId,
      ...(ctx.isSuperAdmin ? {} : { bookings: { some: inRegion } }),
    },
    include: {
      addresses: { where: { isDefault: true }, take: 1, include: { region: true } },
      paymentMethods: { where: { status: "ACTIVE" }, orderBy: { createdAt: "desc" } },
      bookings: {
        where: { ...inRegion, status: { in: ["ACTIVE", "PAUSED", "PENDING"] } },
        include: { service: true },
        orderBy: { createdAt: "desc" },
      },
      _count: { select: { bookings: { where: inRegion } } },
    },
  });
  if (!c)
    return (
      <Gone id={id} label="Customer" closeHref={closeHref}>
        This customer isn&apos;t in your list any more.
      </Gone>
    );

  const [next, failed] = await Promise.all([
    prisma.job.findMany({
      where: {
        customerId: c.id,
        ...inRegion,
        status: { in: [...OPEN_VISIT] },
        scheduledDate: { gte: localDateToDateColumn(todayIn(timezone)) },
      },
      include: {
        assignments: {
          where: { status: { in: ["ACCEPTED", "OFFERED"] } },
          include: { cleaner: { select: { firstName: true } } },
        },
      },
      orderBy: { scheduledStartAt: "asc" },
      take: NEXT,
    }),
    prisma.job.count({ where: { customerId: c.id, ...inRegion, paymentStatus: "FAILED" } }),
  ]);

  const home = c.addresses[0];
  const card =
    c.paymentMethods.find((m) => m.id === c.defaultPaymentMethodId) ?? c.paymentMethods[0];
  const homeNotes = home
    ? [
        home.entryInstructions,
        home.parkingInstructions,
        home.pets ? `Pets: ${home.pets}` : null,
      ].filter(Boolean)
    : [];

  return (
    <Inspector id={c.id} label={`Customer ${c.firstName} ${c.lastName}`} closeHref={closeHref}>
      <Head
        kicker={`Customer since ${c.createdAt.toLocaleDateString(locale, { month: "long", year: "numeric" })}`}
        title={`${c.firstName} ${c.lastName}`}
        sub={home ? home.region.name : undefined}
        contact={c.anonymizedAt ? null : <Contact phone={c.phone} email={c.email} />}
      >
        {c.anonymizedAt ? <StatusPill status="ANONYMIZED" /> : null}
        {c.tags.map((t) => (
          <span
            key={t}
            className="rounded-sm border px-1.5 text-xs leading-5 text-muted-foreground"
          >
            {t}
          </span>
        ))}
      </Head>

      {c.anonymizedAt ? (
        <p className="mb-5 text-sm text-muted-foreground">
          Their personal data was removed on request; bookings and charges stay for the books.
        </p>
      ) : null}

      <Section title="Coming up">
        <VisitLines
          visits={next.map((j) => ({
            ...j,
            detail: j.assignments.map((a) => a.cleaner.firstName).join(", ") || null,
          }))}
          empty="Nothing booked from today on."
        />
      </Section>

      <Section
        title="Bookings"
        aside={
          c._count.bookings > c.bookings.length ? (
            <span className="text-xs text-muted-foreground">{c._count.bookings} in all</span>
          ) : null
        }
      >
        {c.bookings.length ? (
          <ul className="flex flex-col gap-2">
            {c.bookings.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <Link
                    href={`/admin/bookings/${b.id}`}
                    className="font-mono text-xs font-medium hover:underline"
                  >
                    {b.bookingNumber}
                  </Link>
                  <span className="block truncate text-xs text-muted-foreground">
                    {b.service.name} · {FREQUENCY[b.frequency]}
                  </span>
                </span>
                <StatusPill status={b.status} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No running bookings.</p>
        )}
      </Section>

      {home && !c.anonymizedAt ? (
        <Section title="Home">
          <p className="text-sm">{addressLine(home)}</p>
          {homeNotes.length ? <Note>{homeNotes.join(" · ")}</Note> : null}
        </Section>
      ) : null}

      <Section title="Money">
        <Facts>
          <Fact label="Card">
            {card ? (
              `${card.brand} •••• ${card.last4}`
            ) : (
              <span className="font-medium text-warning">None on file</span>
            )}
          </Fact>
          {failed ? (
            <Fact label="Failed charges">
              <span className="font-medium text-warning">{failed}</span>
            </Fact>
          ) : null}
        </Facts>
      </Section>

      {c.notes ? (
        <Section title="Notes">
          <p className="text-sm whitespace-pre-line">{c.notes}</p>
        </Section>
      ) : null}

      <FullLink href={`/admin/customers/${c.id}`}>Open the whole customer</FullLink>
    </Inspector>
  );
}
