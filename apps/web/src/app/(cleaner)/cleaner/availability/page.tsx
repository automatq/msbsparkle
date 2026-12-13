import { AvailabilityForm } from "@/components/cleaner/availability-form";
import { StatusWord } from "@/components/ui/status-word";
import { currentCleaner } from "@/modules/cleaner/current";
import { getAvailability } from "@/modules/cleaner/service";

export const dynamic = "force-dynamic";

export default async function AvailabilityPage() {
  const cleaner = await currentCleaner();
  if (!cleaner) return null;
  const { timezone, availability, timeOff } = await getAvailability(cleaner);
  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-4xl font-semibold sm:text-5xl">Availability</h1>
        <p className="mt-3 text-muted-foreground">Times are in {timezone.replace("_", " ")}.</p>
      </div>
      <AvailabilityForm
        initial={availability.map((a) => ({
          weekday: a.weekday,
          startLocal: a.startLocal,
          endLocal: a.endLocal,
        }))}
      />
      {timeOff.length ? (
        <section>
          <h2 className="text-2xl font-semibold">Time off</h2>
          <ul className="mt-4 border-t border-foreground">
            {timeOff.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b py-3.5"
              >
                <span className="narrow flex-1 font-medium">
                  {t.startsAt.toISOString().slice(0, 10)} → {t.endsAt.toISOString().slice(0, 10)}
                  {t.reason ? (
                    <span className="font-sans font-normal text-muted-foreground">
                      {" "}
                      · {t.reason}
                    </span>
                  ) : null}
                </span>
                <StatusWord status={t.status} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
