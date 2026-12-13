import { cn } from "cn";
import { formatInZone } from "@/modules/shared/dates";

/** A day as Trvali draws a departure's: the date large, the weekday and month small under it. */
export function DateMark({
  at,
  timezone,
  className,
}: {
  at: Date;
  timezone: string;
  className?: string;
}) {
  return (
    <div className={cn("leading-none", className)}>
      <p className="wide text-4xl font-semibold">{formatInZone(at, timezone, "d")}</p>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {formatInZone(at, timezone, "EEE, MMM")}
      </p>
    </div>
  );
}
