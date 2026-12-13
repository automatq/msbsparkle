"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { compressImage } from "@/components/cleaner/compress-image";
import {
  checkInAction,
  checkOutAction,
  enRouteAction,
  respondToOfferAction,
  toggleChecklistAction,
  uploadPhotoAction,
  type CleanerActionResult,
} from "@/modules/cleaner/actions";

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<CleanerActionResult>) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        if (res.message) toast.success(res.message);
        res.warnings?.forEach((w) => toast.warning(w));
        router.refresh();
      } else toast.error(res.message);
    });
  return { run, pending };
}

async function position(): Promise<{ lat: number; lng: number } | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { timeout: 5000, maximumAge: 60_000 },
    );
  });
}

export function OfferButtons({ jobId }: { jobId: string }) {
  const { run, pending } = useRun();
  return (
    <div className="flex gap-2">
      <Button
        className="h-16 flex-1 justify-between rounded-3xl px-6 text-lg"
        disabled={pending}
        onClick={() => run(() => respondToOfferAction(jobId, true))}
        data-testid="accept"
      >
        <span className="wide font-semibold">Accept</span>
        <ArrowRight className="size-5" aria-hidden />
      </Button>
      <Button
        className="h-16 rounded-3xl px-6 text-lg"
        variant="secondary"
        disabled={pending}
        onClick={() => {
          if (window.confirm("Decline this job?")) run(() => respondToOfferAction(jobId, false));
        }}
      >
        Decline
      </Button>
    </div>
  );
}

export function ProgressButtons({
  jobId,
  canGoEnRoute,
  checkedIn,
  checkedOut,
}: {
  jobId: string;
  canGoEnRoute: boolean;
  checkedIn: boolean;
  checkedOut: boolean;
}) {
  const { run, pending } = useRun();
  if (checkedOut)
    return (
      <p className="wide text-xl font-semibold text-success">
        You&apos;re checked out of this job.
      </p>
    );
  if (!checkedIn) {
    return (
      <div className="flex gap-2">
        {canGoEnRoute ? (
          <Button
            variant="secondary"
            className="h-16 rounded-3xl px-6 text-lg"
            disabled={pending}
            onClick={() => run(async () => enRouteAction(jobId, await position()))}
          >
            On my way
          </Button>
        ) : null}
        <Button
          className="h-16 flex-1 justify-between rounded-3xl px-6 text-lg"
          disabled={pending}
          onClick={() => run(async () => checkInAction(jobId, await position()))}
          data-testid="check-in"
        >
          <span className="wide font-semibold">{pending ? "…" : "Check in"}</span>
          <ArrowRight className="size-5" aria-hidden />
        </Button>
      </div>
    );
  }
  return (
    <Button
      className="h-16 w-full justify-between rounded-3xl px-6 text-lg"
      disabled={pending}
      onClick={() => run(async () => checkOutAction(jobId, await position()))}
      data-testid="check-out"
    >
      <span className="wide font-semibold">{pending ? "…" : "Check out & complete"}</span>
      <ArrowRight className="size-5" aria-hidden />
    </Button>
  );
}

export function Checklist({
  jobId,
  items,
  editable,
}: {
  jobId: string;
  items: { id: string; section: string; label: string; done: boolean; requiresPhoto: boolean }[];
  editable: boolean;
}) {
  const { run } = useRun();
  const [local, setLocal] = useState(items);
  const sections = [...new Set(local.map((i) => i.section))];
  const done = local.filter((i) => i.done).length;
  return (
    <div className="mt-4 space-y-6">
      <div className="flex gap-1" aria-label={`${done} of ${local.length} done`}>
        {local.map((i) => (
          <span
            key={i.id}
            className={cn("h-1.5 flex-1 rounded-full", i.done ? "bg-hue" : "bg-well-strong")}
          />
        ))}
      </div>
      <p className="-mt-4 text-sm text-muted-foreground">
        {done}/{local.length} done
      </p>
      {sections.map((s) => (
        <div key={s}>
          <p className="wide mb-1 font-semibold">{s}</p>
          <ul className="border-t border-foreground">
            {local
              .filter((i) => i.section === s)
              .map((i) => (
                <li key={i.id} className="border-b">
                  <label
                    className={cn(
                      "flex min-h-14 cursor-pointer items-center gap-3 py-3",
                      i.done && "text-muted-foreground line-through",
                    )}
                  >
                    <span className="relative flex shrink-0">
                      <input
                        type="checkbox"
                        className="peer size-6 shrink-0 cursor-pointer appearance-none rounded-full bg-background inset-ring-[1.5px] inset-ring-input transition-colors checked:bg-hue checked:inset-ring-hue disabled:cursor-not-allowed"
                        checked={i.done}
                        disabled={!editable}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setLocal((l) => l.map((x) => (x.id === i.id ? { ...x, done: next } : x)));
                          run(() => toggleChecklistAction(jobId, i.id, next));
                        }}
                        data-testid={`check-${i.id}`}
                      />
                      <Check
                        aria-hidden
                        className="pointer-events-none absolute inset-0 m-auto size-3.5 text-hue-ink opacity-0 peer-checked:opacity-100"
                      />
                    </span>
                    <span>
                      {i.label}
                      {i.requiresPhoto ? (
                        <span className="ml-1.5 text-xs font-medium text-warning no-underline">
                          photo
                        </span>
                      ) : null}
                    </span>
                  </label>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function PhotoUpload({
  jobId,
  kind,
}: {
  jobId: string;
  kind: "BEFORE" | "AFTER" | "ISSUE";
}) {
  const { run, pending } = useRun();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <label
      className={cn(
        "flex h-12 cursor-pointer items-center justify-center rounded-full bg-well text-sm font-medium transition-colors hover:bg-well-strong",
        pending && "opacity-50",
      )}
    >
      <input
        ref={ref}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        capture="environment"
        className="hidden"
        disabled={pending}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          run(async () => {
            const fd = new FormData();
            fd.set("file", await compressImage(f));
            return uploadPhotoAction(jobId, kind, fd);
          });
          if (ref.current) ref.current.value = "";
        }}
        data-testid={`photo-${kind}`}
      />
      + {kind === "BEFORE" ? "Before" : kind === "AFTER" ? "After" : "Issue"} photo
    </label>
  );
}
