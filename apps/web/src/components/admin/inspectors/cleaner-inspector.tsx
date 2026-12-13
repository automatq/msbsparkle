import { StatusPill } from "@/components/admin/mantine/status-badge";
import { DecideTimeOff } from "@/components/admin/time-off-panel";
import type { Ctx } from "@/modules/auth/session";
import { prisma } from "@/modules/db/client";
import { timeOffDays } from "@/modules/scheduling/time-off";
import { timezone } from "@/modules/shared/country";
import { addLocalDays, localDateToDateColumn, todayIn } from "@/modules/shared/dates";
import { Fact, Facts, Inspector, Section } from "../shell/inspector";
import {
  Contact,
  daysLabel,
  FullLink,
  Gone,
  Head,
  OPEN_VISIT,
  payLabel,
  VisitLines,
} from "./parts";
import { weekLabel } from "./week";

/** How many of the cleaner's coming visits the panel lists. */
const NEXT = 6;
/** How far ahead "coming up" looks, in days after today. */
const AHEAD = 7;

/**
 * One cleaner beside the list of cleaners: how to reach them, the time off they've asked for
 * (approve or deny, one press each), the visits they have this week, and where and when they
 * work. Editing the profile stays on the whole cleaner.
 */
export async function CleanerInspector({
  ctx,
  id,
  closeHref,
}: {
  ctx: Ctx;
  id: string;
  closeHref: string;
}) {
  const today = todayIn(timezone);
  const c = await prisma.cleaner.findFirst({
    // The same cleaners the list shows: based in, or also working in, one of the admin's regions.
    where: {
      id,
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
      regions: { include: { region: { select: { name: true } } } },
      availability: true,
    },
  });
  if (!c)
    return (
      <Gone id={id} label="Cleaner" closeHref={closeHref}>
        This cleaner isn&apos;t in your list any more.
      </Gone>
    );
  // Like the whole page: a cleaner's details belong to the admins of their home region.
  if (!ctx.isSuperAdmin && !ctx.regionIds.includes(c.homeRegionId))
    return (
      <Gone id={c.id} label={`Cleaner ${c.firstName} ${c.lastName}`} closeHref={closeHref}>
        {c.firstName} {c.lastName} is based in {c.homeRegion.name}, so their details are kept by
        that region&apos;s admins.
      </Gone>
    );

  const [coming, timeOff] = await Promise.all([
    prisma.assignment.findMany({
      where: {
        cleanerId: c.id,
        status: { in: ["ACCEPTED", "OFFERED"] },
        job: {
          status: { in: [...OPEN_VISIT] },
          scheduledDate: {
            gte: localDateToDateColumn(today),
            lte: localDateToDateColumn(addLocalDays(today, AHEAD)),
          },
        },
      },
      include: {
        job: { include: { customer: { select: { firstName: true, lastName: true } } } },
      },
      orderBy: { job: { scheduledStartAt: "asc" } },
    }),
    prisma.timeOff.findMany({
      where: {
        cleanerId: c.id,
        status: { in: ["REQUESTED", "APPROVED"] },
        endsAt: { gte: localDateToDateColumn(today) },
      },
      orderBy: { startsAt: "asc" },
      take: 4,
    }),
  ]);

  const now = localDateToDateColumn(today);
  const week = weekLabel(
    c.availability.filter(
      (a) => a.effectiveFrom <= now && (!a.effectiveTo || a.effectiveTo >= now),
    ),
  );
  const areas = [
    c.homeRegion.name,
    ...c.regions.filter((r) => r.regionId !== c.homeRegionId).map((r) => r.region.name),
  ];

  return (
    <Inspector id={c.id} label={`Cleaner ${c.firstName} ${c.lastName}`} closeHref={closeHref}>
      <Head
        kicker={`${c.homeRegion.name} · ${payLabel(c)}`}
        title={`${c.firstName} ${c.lastName}`}
        contact={<Contact phone={c.phone} email={c.email} />}
      >
        <span data-testid="inspector-status" data-status={c.status}>
          <StatusPill status={c.status} />
        </span>
      </Head>

      {timeOff.length ? (
        <Section title="Time off">
          <ul className="flex flex-col gap-2.5">
            {timeOff.map((t) => {
              const { from, to } = timeOffDays(t);
              return (
                <li
                  key={t.id}
                  data-testid={`inspector-time-off-${t.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <span className="min-w-0">
                    <span className="font-medium">{daysLabel(from, to)}</span>
                    <span
                      className={
                        t.status === "REQUESTED"
                          ? "block text-xs font-medium text-warning"
                          : "block text-xs text-muted-foreground"
                      }
                    >
                      {t.status === "REQUESTED" ? "Asked for" : "Approved"}
                      {t.reason ? ` · ${t.reason}` : ""}
                    </span>
                  </span>
                  {t.status === "REQUESTED" ? (
                    <span className="flex gap-2">
                      <DecideTimeOff row={{ id: t.id, status: t.status }} cleanerId={c.id} />
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Section>
      ) : null}

      <Section
        title={`Next ${AHEAD} days`}
        aside={
          coming.length > NEXT ? (
            <span className="text-xs text-muted-foreground">{coming.length} visits</span>
          ) : null
        }
      >
        <VisitLines
          visits={coming.slice(0, NEXT).map((a) => ({
            ...a.job,
            detail: `${a.job.customer.firstName} ${a.job.customer.lastName[0] ?? ""}.${a.status === "OFFERED" ? " · offered, not yet accepted" : ""}`,
          }))}
          empty="Nothing booked yet."
        />
      </Section>

      <Section title="Works">
        <Facts>
          <Fact label={areas.length > 1 ? "Areas" : "Area"}>{areas.join(", ")}</Fact>
          <Fact label="Hours">
            {week || <span className="font-medium text-warning">None set</span>}
          </Fact>
          <Fact label="At most">
            {c.maxJobsPerDay} visit{c.maxJobsPerDay === 1 ? "" : "s"} a day
          </Fact>
          <Fact label="Background check">
            {c.backgroundCheckStatus === "CLEARED" ? (
              "Cleared"
            ) : (
              <span className="font-medium text-warning">
                {c.backgroundCheckStatus.charAt(0) + c.backgroundCheckStatus.slice(1).toLowerCase()}
              </span>
            )}
          </Fact>
          <Fact label="Rating">
            {c.ratingAvg ? `★ ${Number(c.ratingAvg).toFixed(2)} (${c.ratingCount})` : "None yet"}
          </Fact>
        </Facts>
      </Section>

      {c.notes ? (
        <Section title="Notes">
          <p className="text-sm whitespace-pre-line">{c.notes}</p>
        </Section>
      ) : null}

      <FullLink href={`/admin/cleaners/${c.id}`}>Open the whole cleaner</FullLink>
    </Inspector>
  );
}
