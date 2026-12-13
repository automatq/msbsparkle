import { NextColumn } from "@/components/admin/today/next-column";
import { WeekBoard } from "@/components/admin/today/week-board";
import { loadToday } from "@/modules/admin/today";
import { count } from "@/modules/admin/next-rules";
import { requireRole } from "@/modules/auth/session";
import { timezone } from "@/modules/shared/country";
import { formatCents } from "@/modules/shared/money";

export const dynamic = "force-dynamic";

/**
 * Today: the first screen. The week drawn as the work, and beside it Next, what is waiting for
 * you with its fix a press away; the big button under Next does the first of it.
 */
export default async function TodayPage() {
  const ctx = await requireRole("/admin/login", "SUPER_ADMIN", "REGION_ADMIN");
  const t = await loadToday(ctx, timezone);

  const said = [
    `${count(t.visitsToday, "visit")} today${t.onTheRoad ? `, ${t.onTheRoad} under way` : ""}.`,
    t.unassignedWeek
      ? `${count(t.unassignedWeek, "visit")} this week without a cleaner.`
      : "Every visit this week has a cleaner.",
    t.toCollectCents ? `${formatCents(t.toCollectCents)} to collect.` : null,
  ].filter(Boolean);

  return (
    <div
      className="grid gap-x-10 gap-y-10 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start"
      data-testid="today"
    >
      <div className="min-w-0 space-y-10">
        <h1 className="max-w-3xl text-3xl font-semibold sm:text-4xl">
          {said.map((s, i) => (
            <span key={i} className={i ? "text-muted-foreground" : undefined}>
              {i ? " " : ""}
              {s}
            </span>
          ))}
        </h1>
        <WeekBoard week={t.week} />
      </div>
      <NextColumn items={t.next} />
    </div>
  );
}
