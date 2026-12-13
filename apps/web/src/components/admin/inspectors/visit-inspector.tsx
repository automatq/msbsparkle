import Link from "next/link";
import { StatusPill } from "@/components/admin/mantine/status-badge";
import { UnassignButton } from "@/components/admin/mantine/job-detail";
import type { Ctx } from "@/modules/auth/session";
import { prisma } from "@/modules/db/client";
import { regionWhere } from "@/modules/db/scoped";
import { serviceHue } from "@/modules/marketing/hues";
import { suggestCleaners } from "@/modules/scheduling/dispatch";
import { formatInZone } from "@/modules/shared/dates";
import { formatCents } from "@/modules/shared/money";
import { Fact, Facts, Inspector, Section } from "../shell/inspector";
import { addressLine, Contact, FullLink, Gone, Head, Note, OPEN_VISIT } from "./parts";
import { AssignButton, ChargeButton } from "./visit-actions";

/** How many suggested cleaners the panel shows; the full page has the rest. */
const PICKS = 3;

type Address = Parameters<typeof addressLine>[0] & { entryInstructions?: string | null };

/**
 * One visit beside the list of visits: when, who cleans (and who could, one press each), whose
 * home, and the money. The one next step, if there is one, is the big button: assign the best
 * pick, or charge a finished visit that isn't paid.
 */
export async function VisitInspector({
  ctx,
  id,
  closeHref,
}: {
  ctx: Ctx;
  id: string;
  closeHref: string;
}) {
  const job = await prisma.job.findFirst({
    where: { id, organizationId: ctx.orgId, ...regionWhere(ctx) },
    include: {
      customer: true,
      service: true,
      region: true,
      booking: true,
      activeQuote: true,
      assignments: {
        where: { status: { in: ["ACCEPTED", "OFFERED"] } },
        include: { cleaner: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!job)
    return (
      <Gone id={id} label="Visit" closeHref={closeHref}>
        This visit isn&apos;t in your list any more.
      </Gone>
    );

  const open = (OPEN_VISIT as readonly string[]).includes(job.status);
  const onJob = new Set(job.assignments.map((a) => a.cleanerId));
  const picks = open
    ? (await suggestCleaners(job.id)).filter((s) => !onJob.has(s.id)).slice(0, PICKS)
    : [];
  const best = job.assignments.length === 0 ? picks.find((s) => s.eligible) : undefined;
  const unpaid =
    job.status === "COMPLETED" &&
    (job.paymentStatus === "UNPAID" || job.paymentStatus === "FAILED");
  const addr = job.addressSnapshot as Address;
  const hours = Math.round((job.estimatedMinutes / 60) * 10) / 10;

  return (
    <Inspector id={job.id} label={`Visit ${job.booking.bookingNumber}`} closeHref={closeHref}>
      <Head
        kicker={
          <>
            <span data-hue={serviceHue(job.service.slug)} className="h-3 w-1 rounded-sm bg-hue" />
            {job.service.name} ·{" "}
            <Link href={`/admin/bookings/${job.bookingId}`} className="font-mono hover:underline">
              {job.booking.bookingNumber}
            </Link>
          </>
        }
        title={formatInZone(job.scheduledStartAt, job.timezone, "EEEE, MMMM d")}
        sub={`${job.windowStartLocal}–${job.windowEndLocal} · about ${hours}h · ${job.region.name}`}
      >
        <span data-testid="inspector-status" data-status={job.status}>
          <StatusPill status={job.status} />
        </span>
        <StatusPill status={job.paymentStatus} />
      </Head>

      {best ? (
        <div className="mb-5">
          <AssignButton jobId={job.id} cleanerId={best.id} name={best.firstName} eligible isKey />
        </div>
      ) : unpaid ? (
        <div className="mb-5">
          <ChargeButton jobId={job.id} retry={job.paymentStatus === "FAILED"} />
        </div>
      ) : null}

      <Section title="Cleaner">
        <ul className="flex flex-col gap-2">
          {job.assignments.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0">
                <Link
                  href={`/admin/cleaners/${a.cleanerId}`}
                  className="font-medium hover:underline"
                >
                  {a.cleaner.firstName} {a.cleaner.lastName}
                </Link>
                {a.status === "OFFERED" ? (
                  <span className="text-muted-foreground"> · offered</span>
                ) : null}
              </span>
              {open ? <UnassignButton jobId={job.id} cleanerId={a.cleanerId} /> : null}
            </li>
          ))}
          {job.assignments.length === 0 ? (
            <li className="text-sm font-medium text-warning">Nobody yet</li>
          ) : null}
        </ul>
        {picks.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-2 border-t border-dashed pt-3">
            {picks.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{s.firstName}</span>
                  {s.warnings.length ? (
                    <span className="block truncate text-xs text-warning">
                      {s.warnings.join(" · ")}
                    </span>
                  ) : s.reasons.length ? (
                    <span className="block truncate text-xs text-muted-foreground">
                      {s.reasons.join(" · ")}
                    </span>
                  ) : null}
                </span>
                <AssignButton
                  jobId={job.id}
                  cleanerId={s.id}
                  name={s.firstName}
                  eligible={s.eligible}
                />
              </li>
            ))}
          </ul>
        ) : null}
      </Section>

      <Section title="Home">
        <p className="text-sm">
          <Link href={`/admin/customers/${job.customerId}`} className="font-medium hover:underline">
            {job.customer.firstName} {job.customer.lastName}
          </Link>
        </p>
        <p className="text-sm text-muted-foreground">{addressLine(addr)}</p>
        <Contact phone={job.customer.phone} email={job.customer.email} />
        {addr.entryInstructions || job.customerNotes ? (
          <Note>{[addr.entryInstructions, job.customerNotes].filter(Boolean).join(" · ")}</Note>
        ) : null}
      </Section>

      <Section title="The clean">
        <Facts>
          <Fact label="Rooms">
            {job.bedrooms} bed · {Number(job.bathrooms)} bath
            {job.sqft ? ` · ${job.sqft} sq ft` : ""}
          </Fact>
          <Fact label="Total">
            {formatCents((job.activeQuote?.totalCents ?? 0) + job.tipCents)}
          </Fact>
        </Facts>
      </Section>

      <FullLink href={`/admin/jobs/${job.id}`}>Open the whole visit</FullLink>
    </Inspector>
  );
}
