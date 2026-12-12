"use client";

import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "cn";
import {
  assignAction,
  autoAssignDayAction,
  chargeNowAction,
  type ActionResult,
} from "@/modules/admin/actions";
import { keyOf, type NextAction, type NextItem } from "@/modules/admin/next-rules";
import { decideTimeOffAction } from "@/modules/admin/time-off-actions";

function perform(a: Exclude<NextAction, { kind: "link" }>): Promise<ActionResult> {
  switch (a.kind) {
    case "assign":
      return assignAction(a.jobId, a.cleanerId);
    case "autoAssign":
      return autoAssignDayAction(a.regionId, a.date);
    case "charge":
      return chargeNowAction(a.jobId);
    case "timeOff":
      return decideTimeOffAction(a.timeOffId, a.decision, a.cleanerId);
  }
}

const BAR = { warning: "bg-warning", destructive: "bg-destructive" } as const;

/**
 * The inspector of the first screen: Next, what is waiting, the most pressing first, each with
 * its fix a press away. Under it, the big button does the first of them.
 */
export function NextColumn({ items: all }: { items: NextItem[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  // What was just dealt with leaves at once; the page catches up behind it (working out the
  // best cleaners again takes a few seconds).
  const [done, setDone] = useState<Set<string>>(new Set());
  const [, start] = useTransition();
  const items = all.filter((i) => !done.has(i.id));
  const key = keyOf(items);

  function run(item: NextItem, a: NextAction) {
    if (a.kind === "link") {
      router.push(a.href);
      return;
    }
    const tag = `${item.id}:${a.label}`;
    setBusy(tag);
    start(async () => {
      const res = await perform(a);
      setBusy(null);
      if (res.ok) {
        setDone((d) => new Set(d).add(item.id));
        toast.success(res.message ?? "Done");
        res.warnings?.forEach((w) => toast.warning(w));
        router.refresh();
      } else toast.error(res.message);
    });
  }

  const groups = (["now", "soon"] as const)
    .map((when) => ({ when, items: items.filter((i) => i.when === when) }))
    .filter((g) => g.items.length);

  return (
    <aside className="space-y-3 lg:sticky lg:top-20">
      <section aria-label="Next" className="rounded-3xl bg-well p-6" data-testid="next-list">
        <div className="flex items-baseline justify-between">
          <h2 className="text-3xl font-semibold">Next</h2>
          <span className="narrow text-sm text-muted-foreground">{items.length}</span>
        </div>
        {items.length === 0 ? (
          <p className="mt-5 flex items-center gap-2 text-muted-foreground">
            <Check className="size-4 text-success" aria-hidden />
            Nothing is waiting. Every visit this week has a cleaner.
          </p>
        ) : null}
        {groups.map((g) => (
          <div key={g.when} className="mt-5">
            <p className="text-sm text-muted-foreground">{g.when === "now" ? "Now" : "Soon"}</p>
            <ul className="mt-2 space-y-4">
              {g.items.map((item) => (
                <li
                  key={item.id}
                  data-hue={item.hue}
                  aria-busy={busy?.startsWith(`${item.id}:`) || undefined}
                  className="flex gap-3 transition-opacity aria-busy:opacity-50"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "w-1.5 shrink-0 rounded-full",
                      item.hue ? "bg-hue" : item.tone ? BAR[item.tone] : "bg-foreground",
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    {item.href ? (
                      <Link href={item.href} className="font-semibold hover:underline">
                        {item.title}
                      </Link>
                    ) : (
                      <p className="font-semibold">{item.title}</p>
                    )}
                    <p className="text-sm text-muted-foreground">
                      {item.note ? (
                        <span
                          className={cn(
                            "font-medium",
                            item.tone === "destructive" ? "text-destructive" : "text-warning",
                          )}
                        >
                          {item.note}{" "}
                        </span>
                      ) : null}
                      {item.detail}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.actions.map((a, i) => (
                        <button
                          key={a.label}
                          type="button"
                          disabled={busy !== null}
                          onClick={() => run(item, a)}
                          className={cn(
                            "h-9 rounded-full px-4 text-sm font-medium transition-colors disabled:opacity-50",
                            i === 0
                              ? "bg-background hover:bg-well-strong"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {busy === `${item.id}:${a.label}` ? "…" : a.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      {key ? (
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => run(key.item, key.action)}
          data-testid="today-key"
          className="flex h-16 w-full items-center justify-between gap-4 rounded-3xl bg-primary px-6 text-left text-primary-foreground transition-[opacity,transform] duration-150 active:scale-[0.99] disabled:opacity-50 motion-reduce:active:scale-100"
        >
          <span className="wide shrink-0 text-lg font-semibold">{key.action.label}</span>
          <span className="flex min-w-0 items-center gap-3 text-sm opacity-70">
            <span className="truncate">{key.item.title}</span>
            <ArrowRight className="size-5 shrink-0" aria-hidden />
          </span>
        </button>
      ) : (
        <Link
          href="/admin/bookings/new"
          className="flex h-16 w-full items-center justify-between rounded-3xl bg-primary px-6 text-primary-foreground"
        >
          <span className="wide text-lg font-semibold">New booking</span>
          <ArrowRight className="size-5" aria-hidden />
        </Link>
      )}
    </aside>
  );
}
