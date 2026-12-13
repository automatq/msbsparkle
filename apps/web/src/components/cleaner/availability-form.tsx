"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestTimeOffAction, saveAvailabilityAction } from "@/modules/cleaner/actions";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
type Row = { weekday: number; startLocal: string; endLocal: string };

export function AvailabilityForm({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState<Row[]>(initial);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const get = (d: number) => rows.find((r) => r.weekday === d);
  const set = (d: number, on: boolean, s = "08:00", e = "17:00") =>
    setRows((r) => [
      ...r.filter((x) => x.weekday !== d),
      ...(on ? [{ weekday: d, startLocal: s, endLocal: e }] : []),
    ]);
  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(res.message ?? "Saved");
        router.refresh();
      } else toast.error(res.message ?? "Failed");
    });
  return (
    <div className="space-y-12">
      <section>
        <h2 className="text-2xl font-semibold">Each week</h2>
        <ul className="mt-4 border-t border-foreground">
          {DAYS.map((d, i) => {
            const r = get(i);
            return (
              <li key={d} className="flex min-h-16 items-center gap-4 border-b py-2.5">
                <label className="flex w-24 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-5 accent-foreground"
                    checked={!!r}
                    onChange={(e) => set(i, e.target.checked)}
                  />
                  <span className="wide font-semibold">{d}</span>
                </label>
                {r ? (
                  <div className="flex flex-1 items-center gap-2">
                    <Input
                      type="time"
                      aria-label={`${d} from`}
                      value={r.startLocal}
                      onChange={(e) => set(i, true, e.target.value, r.endLocal)}
                      className="narrow w-32"
                    />
                    <span className="text-muted-foreground">–</span>
                    <Input
                      type="time"
                      aria-label={`${d} until`}
                      value={r.endLocal}
                      onChange={(e) => set(i, true, r.startLocal, e.target.value)}
                      className="narrow w-32"
                    />
                  </div>
                ) : (
                  <span className="text-muted-foreground">Off</span>
                )}
              </li>
            );
          })}
        </ul>
        <Button
          className="mt-6"
          disabled={pending}
          onClick={() => run(() => saveAvailabilityAction(rows))}
        >
          Save availability
        </Button>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Request time off</h2>
        <div className="mt-4 max-w-lg space-y-3 border-t border-foreground pt-5">
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="date"
              aria-label="First day"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
            <Input
              type="date"
              aria-label="Last day"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason (optional)"
          />
          <Button
            variant="secondary"
            disabled={pending || !from || !to}
            onClick={() => run(() => requestTimeOffAction(from, to, reason))}
          >
            Request
          </Button>
        </div>
      </section>
    </div>
  );
}
