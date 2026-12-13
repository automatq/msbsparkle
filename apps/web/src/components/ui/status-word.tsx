import { cn } from "cn";

/**
 * A status as a word with a small mark, in the colour of the state (globals.css: colour is for
 * state, on words and small marks; no badges). Done is green, waiting is amber, stopped is red,
 * refunded is grey, and the rest (on its way, in progress) is plain.
 */
type Tone = "success" | "warning" | "destructive" | "muted" | "plain";

const TONE: Record<string, Tone> = {
  COMPLETED: "success",
  PAID: "success",
  CAPTURED: "success",
  SUCCEEDED: "success",
  ACTIVE: "success",
  ACCEPTED: "success",
  APPROVED: "success",
  PENDING: "warning",
  OFFERED: "warning",
  REQUIRES_ACTION: "warning",
  PAUSED: "warning",
  UNPAID: "warning",
  CANCELLED: "destructive",
  FAILED: "destructive",
  NO_SHOW: "destructive",
  DECLINED: "destructive",
  DENIED: "destructive",
  REFUNDED: "muted",
  PARTIALLY_REFUNDED: "muted",
};

const COLOUR: Record<Tone, string> = {
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
  muted: "text-muted-foreground",
  plain: "text-foreground",
};

/** "IN_PROGRESS" → "In progress". */
export function statusLabel(status: string): string {
  const s = status.replaceAll("_", " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function StatusWord({
  status,
  label,
  className,
}: {
  status: string;
  /** Said instead of the status itself, e.g. "New offer" for OFFERED. */
  label?: string;
  className?: string;
}) {
  const tone = TONE[status] ?? "plain";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap",
        COLOUR[tone],
        className,
      )}
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden />
      {label ?? statusLabel(status)}
    </span>
  );
}
