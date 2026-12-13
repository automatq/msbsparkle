import Link from "next/link";
import type { CSSProperties } from "react";
import { cn } from "cn";
import type { BoardDay } from "@/modules/admin/today";
import { locale } from "@/modules/shared/country";

/** The sooner the day, the taller it is drawn. */
const HEIGHTS = ["h-24", "h-20", "h-16", "h-14", "h-12", "h-12", "h-12"];

function dayParts(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d));
  const part = (o: Intl.DateTimeFormatOptions) =>
    at.toLocaleDateString(locale, { ...o, timeZone: "UTC" });
  return { day: String(d), sub: `${part({ weekday: "short" })}, ${part({ month: "short" })}` };
}

/**
 * The week as Trvali draws its departures: a row a day, each visit a block in its service's
 * colour, as long as its hours. A visit with a cleaner is solid; one still without is hatched,
 * so the gaps show at a glance. Pressing a visit opens it.
 */
export function WeekBoard({ week }: { week: BoardDay[] }) {
  return (
    <div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <span className="flex items-center gap-2">
          <span data-hue="lagoon" className="cells-on h-3 w-5 rounded-[3px]" />
          With a cleaner
        </span>
        <span className="flex items-center gap-2">
          <span data-hue="lagoon" className="cells-half h-3 w-5 rounded-[3px]" />
          No cleaner yet
        </span>
      </div>
      <ol className="mt-5 space-y-3">
        {week.map((d, i) => {
          const p = dayParts(d.date);
          const open = d.visits.filter((v) => !v.assigned).length;
          return (
            <li key={d.date} className="grid grid-cols-[4rem_1fr_5.5rem] items-center gap-4">
              <div className="leading-none">
                <p className={cn("wide font-semibold", i === 0 ? "text-4xl" : "text-3xl")}>
                  {p.day}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{i === 0 ? "Today" : p.sub}</p>
              </div>
              <div className={cn("flex min-w-0 gap-[3px]", HEIGHTS[i])}>
                {d.visits.length ? (
                  d.visits.map((v) => (
                    <Link
                      key={v.id}
                      href={`/admin/jobs/${v.id}`}
                      data-hue={v.hue}
                      title={`${v.time} · ${v.who}${v.assigned ? "" : " · no cleaner yet"}`}
                      style={{ flexGrow: v.hours, flexBasis: 0, "--n": v.hours } as CSSProperties}
                      className={cn(
                        "@container relative min-w-1.5 overflow-hidden rounded-lg transition-[filter] hover:brightness-110",
                        v.assigned ? "cells-on text-hue-ink" : "cells-half text-foreground",
                      )}
                    >
                      <span className="absolute inset-x-2 bottom-1.5 hidden truncate text-xs font-medium @min-[4.5rem]:block">
                        <span className="narrow">{v.time}</span> {v.who}
                      </span>
                    </Link>
                  ))
                ) : (
                  <span className="flex flex-1 items-center rounded-lg bg-well px-3 text-sm text-muted-foreground">
                    Nothing booked
                  </span>
                )}
              </div>
              <div className="text-right leading-tight">
                <p className="wide text-lg font-semibold">{d.visits.length}</p>
                <p
                  className={cn(
                    "text-xs",
                    open ? "font-medium text-warning" : "text-muted-foreground",
                  )}
                >
                  {open ? `${open} open` : d.visits.length === 1 ? "visit" : "visits"}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
