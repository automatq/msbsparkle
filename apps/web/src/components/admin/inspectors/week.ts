const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Weeks read Monday first, so Mon–Fri is one run and the weekend another. */
const order = (weekday: number) => (weekday + 6) % 7;

type Slot = { weekday: number; startLocal: string; endLocal: string };

/** Days in a row as "Mon–Fri" (three or more), otherwise one by one: "Sat, Sun". */
function runs(weekdays: number[]): string {
  const sorted = [...new Set(weekdays)].sort((a, b) => order(a) - order(b));
  const out: string[] = [];
  for (let i = 0; i < sorted.length;) {
    let j = i;
    while (j + 1 < sorted.length && order(sorted[j + 1]) === order(sorted[j]) + 1) j++;
    if (j - i >= 2) out.push(`${DAYS[sorted[i]]}–${DAYS[sorted[j]]}`);
    else for (let k = i; k <= j; k++) out.push(DAYS[sorted[k]]);
    i = j + 1;
  }
  return out.join(", ");
}

/**
 * A cleaner's usual week in a few words: one part for each set of hours, in the order the week
 * reaches them, such as "Mon–Fri 08:00–16:00 · Sat 09:00–13:00". Empty when no hours are set.
 */
export function weekLabel(slots: Slot[]): string {
  const byHours = new Map<string, number[]>();
  for (const s of [...slots].sort((a, b) => order(a.weekday) - order(b.weekday))) {
    const hours = `${s.startLocal}–${s.endLocal}`;
    byHours.set(hours, [...(byHours.get(hours) ?? []), s.weekday]);
  }
  return [...byHours].map(([hours, days]) => `${runs(days)} ${hours}`).join(" · ");
}
