/**
 * Next: what is waiting for an admin, the most pressing first, each with what to do about it.
 * The page's big button is the first item's first action. Something new that can be waiting for
 * someone is a rule in modules/admin/today.ts that makes NextItems; this file holds what the
 * rules share and how the list is ordered (pure, so it is tested without a database).
 */
import type { Hue } from "@/modules/marketing/hues";

/** What pressing an item's button does. Plain data, so it can cross to the client. */
export type NextAction =
  | { kind: "assign"; label: string; jobId: string; cleanerId: string }
  | { kind: "autoAssign"; label: string; regionId: string; date: string }
  | { kind: "charge"; label: string; jobId: string }
  | {
      kind: "timeOff";
      label: string;
      timeOffId: string;
      cleanerId: string;
      decision: "APPROVED" | "DENIED";
    }
  | { kind: "link"; label: string; href: string };

export type NextItem = {
  /** Stable across reloads, so a list that refreshes behind a press keeps its place. */
  id: string;
  /** Now: today, tomorrow, or already wrong. Soon: the rest of the week. */
  when: "now" | "soon";
  /** What kind of thing it is, by how much it matters: see RANK. Sorts before `at`. */
  rank: number;
  /** Sorts within its kind: the earlier, the higher. Milliseconds. */
  at: number;
  /** A visit's service colour; other items take the tone's, or none. */
  hue?: Hue;
  tone?: "warning" | "destructive";
  title: string;
  /** The problem in a few words ("No cleaner yet"), in the tone's colour. */
  note?: string;
  /** The rest, plain. */
  detail: string;
  /** The first is the primary one (and, for the first item, the big button). */
  actions: NextAction[];
  /** Where the thing itself is, for the title. */
  href?: string;
};

/** How much each kind of thing matters, the most first: a visit nobody will turn up to beats
 * money, which beats an unhappy customer, which beats time off, which beats a new applicant. */
export const RANK = {
  autoAssign: 0,
  assign: 1,
  chargeFailed: 2,
  rating: 3,
  timeOff: 4,
  chargeUnpaid: 5,
  applicants: 6,
  more: 7,
} as const;

/** Now before soon; within each, by kind (RANK), then the earliest first; ties keep the order
 * the rules made them. */
export function orderNext(items: NextItem[]): NextItem[] {
  return items
    .map((item, i) => ({ item, i }))
    .sort(
      (a, b) =>
        (a.item.when === b.item.when ? 0 : a.item.when === "now" ? -1 : 1) ||
        a.item.rank - b.item.rank ||
        a.item.at - b.item.at ||
        a.i - b.i,
    )
    .map(({ item }) => item);
}

/** How far ahead "now" reaches: today and the next two days, so on a Saturday Monday is now. */
export const NOW_DAYS = 2;

/** Up to the horizon (today + NOW_DAYS) is now; anything later is soon. Dates are YYYY-MM-DD. */
export function whenFor(date: string, horizon: string): "now" | "soon" {
  return date <= horizon ? "now" : "soon";
}

/** "1 visit", "3 visits". */
export function count(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** The big button: the first action of the first item that has one. */
export function keyOf(items: NextItem[]): { item: NextItem; action: NextAction } | null {
  for (const item of items) if (item.actions[0]) return { item, action: item.actions[0] };
  return null;
}
