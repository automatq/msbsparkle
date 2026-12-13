import Link from "next/link";
import { currentCleaner } from "@/modules/cleaner/current";
import { getEarnings } from "@/modules/cleaner/service";
import { serviceHue } from "@/modules/marketing/hues";
import { dateColumnToLocalDate } from "@/modules/shared/dates";
import { formatCents } from "@/modules/shared/money";

export const dynamic = "force-dynamic";

export default async function EarningsPage() {
  const cleaner = await currentCleaner();
  if (!cleaner) return null;
  const { pay, weekCents, last30Cents, rows: earnings } = await getEarnings(cleaner);
  const basis =
    pay.payType === "PERCENT_OF_JOB"
      ? `${(pay.payPercentBps ?? 0) / 100}% of each job (pre-tax)`
      : pay.payType === "HOURLY"
        ? `${formatCents(pay.payRateCents ?? 0)}/hour on checked-in time`
        : `${formatCents(pay.payRateCents ?? 0)} per job`;
  return (
    <div className="space-y-14">
      <div>
        <h1 className="text-4xl font-semibold sm:text-5xl">
          <span data-testid="earnings-week">{formatCents(weekCents)}</span>{" "}
          <span className="text-muted-foreground">
            this week, {formatCents(last30Cents)} in the last 30 days.
          </span>
        </h1>
        <p className="mt-4 text-muted-foreground">Paid {basis}. Tips are passed through 100%.</p>
      </div>
      <section>
        <h2 className="text-2xl font-semibold">Jobs</h2>
        <ul className="mt-4 border-t border-foreground">
          {earnings.map((e) => (
            <li key={e.id} className="border-b py-4" data-hue={serviceHue(e.job.service.slug)}>
              <div className="flex items-center gap-4">
                <span className="h-10 w-2 shrink-0 rounded-full bg-hue" aria-hidden />
                <div className="min-w-0 flex-1">
                  <Link href={`/cleaner/jobs/${e.jobId}`} className="font-semibold hover:underline">
                    {dateColumnToLocalDate(e.job.scheduledDate)} · {e.job.service.name}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {e.job.customer.firstName} {e.job.customer.lastName[0]}. ·{" "}
                    <span className="narrow">{e.job.booking.bookingNumber}</span> ·{" "}
                    {e.basis.replaceAll("_", " ").toLowerCase()}
                    {e.tipCents ? ` · tip ${formatCents(e.tipCents)}` : ""} ·{" "}
                    {e.status.toLowerCase()}
                  </p>
                </div>
                <span className="wide text-lg font-semibold">{formatCents(e.totalCents)}</span>
              </div>
            </li>
          ))}
          {earnings.length === 0 ? (
            <li className="border-b py-4 text-muted-foreground">
              Complete your first job to see earnings here.
            </li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}
