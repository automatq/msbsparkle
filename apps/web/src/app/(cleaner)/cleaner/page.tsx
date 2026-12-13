import Link from "next/link";
import { StatusWord } from "@/components/ui/status-word";
import { currentCleaner } from "@/modules/cleaner/current";
import { listJobs } from "@/modules/cleaner/service";
import { serviceHue } from "@/modules/marketing/hues";
import {
  addLocalDays,
  dateColumnToLocalDate,
  formatInZone,
  localDateToDateColumn,
  todayIn,
} from "@/modules/shared/dates";
import { locale } from "@/modules/shared/country";

export const dynamic = "force-dynamic";

export default async function CleanerHome() {
  const cleaner = await currentCleaner();
  if (!cleaner) return null; // the layout explains why
  const today = todayIn(cleaner.timezone);
  const rows = await listJobs(
    cleaner,
    localDateToDateColumn(addLocalDays(today, -1)),
    localDateToDateColumn(addLocalDays(today, 14)),
  );
  const offers = rows.filter((a) => a.status === "OFFERED");
  const todays = rows.filter(
    (a) => a.status === "ACCEPTED" && dateColumnToLocalDate(a.job.scheduledDate) === today,
  );
  const isOpen = (a: (typeof rows)[number]) => !["COMPLETED", "NO_SHOW"].includes(a.job.status);
  const upcoming = rows.filter(
    (a) =>
      a.status === "ACCEPTED" && isOpen(a) && dateColumnToLocalDate(a.job.scheduledDate) > today,
  );
  const recent = rows
    .filter((a) => a.status === "ACCEPTED" && !isOpen(a))
    .slice(-5)
    .reverse();

  const first = todays.find(isOpen);
  const firstAddr = first?.job.addressSnapshot as { line1: string } | undefined;

  const Item = ({ a }: { a: (typeof rows)[number] }) => {
    const addr = a.job.addressSnapshot as { line1: string; city: string };
    return (
      <li className="border-b" data-hue={serviceHue(a.job.service.slug)}>
        <Link
          href={`/cleaner/jobs/${a.jobId}`}
          className="flex items-center gap-4 py-4 transition-colors active:bg-well"
        >
          <span className="h-12 w-2 shrink-0 rounded-full bg-hue" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              <span className="narrow">
                {a.job.windowStartLocal}–{a.job.windowEndLocal}
              </span>{" "}
              · {formatInZone(a.job.scheduledStartAt, a.job.timezone, "EEE MMM d")}
            </p>
            <p>
              {a.job.service.name} · {a.job.customer.firstName} {a.job.customer.lastName[0]}.
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {addr.line1}, {addr.city} · ~{Math.round((a.job.estimatedMinutes / 60) * 10) / 10}h
            </p>
          </div>
          <StatusWord
            status={a.status === "OFFERED" ? "OFFERED" : a.job.status}
            label={a.status === "OFFERED" ? "New offer" : undefined}
          />
        </Link>
      </li>
    );
  };

  return (
    <div className="space-y-14">
      <div>
        <p className="text-muted-foreground">
          {new Date(`${today}T00:00:00Z`).toLocaleDateString(locale, {
            weekday: "long",
            month: "long",
            day: "numeric",
            timeZone: "UTC",
          })}
        </p>
        <h1 className="mt-2 text-4xl font-semibold sm:text-5xl">
          Hi {cleaner.firstName}.{" "}
          <span className="text-muted-foreground">
            {todays.length === 0
              ? upcoming.length
                ? "A free day."
                : "A free day, and nothing booked for the next two weeks yet."
              : `${todays.length} ${todays.length === 1 ? "job" : "jobs"} today${
                  first && firstAddr
                    ? `, the first at ${first.job.windowStartLocal} on ${firstAddr.line1}.`
                    : "."
                }`}
          </span>
        </h1>
      </div>
      {offers.length ? (
        <section>
          <h2 className="text-2xl font-semibold">
            New offers <span className="text-warning">{offers.length}</span>
          </h2>
          <ul className="mt-4 border-t border-foreground">
            {offers.map((a) => (
              <Item key={a.id} a={a} />
            ))}
          </ul>
        </section>
      ) : null}
      <section>
        <h2 className="text-2xl font-semibold">
          Today <span className="text-muted-foreground">{todays.length}</span>
        </h2>
        {todays.length ? (
          <ul className="mt-4 border-t border-foreground">
            {todays.map((a) => (
              <Item key={a.id} a={a} />
            ))}
          </ul>
        ) : (
          <p className="mt-4 border-t border-foreground pt-4 text-muted-foreground">
            Nothing scheduled today.
          </p>
        )}
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Upcoming</h2>
        {upcoming.length ? (
          <ul className="mt-4 border-t border-foreground">
            {upcoming.map((a) => (
              <Item key={a.id} a={a} />
            ))}
          </ul>
        ) : (
          <p className="mt-4 border-t border-foreground pt-4 text-muted-foreground">
            No upcoming jobs in the next two weeks.
          </p>
        )}
      </section>
      {recent.length ? (
        <section>
          <h2 className="text-2xl font-semibold text-muted-foreground">Recently completed</h2>
          <ul className="mt-4 border-t border-foreground">
            {recent.map((a) => (
              <Item key={a.id} a={a} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
