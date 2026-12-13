import { X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "cn";
import { InspectorKeys } from "./inspector-keys";

/**
 * A list with, when a row has been opened, its details beside it. The row is opened by the URL
 * (`?open=<id>`), so it survives a reload and can be shared; the list keeps its filters.
 */
export function WithInspector({
  inspector,
  children,
}: {
  inspector?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="lg:flex lg:items-start lg:gap-6">
      <div className="min-w-0 flex-1">{children}</div>
      {inspector}
    </div>
  );
}

/**
 * The panel of one thing beside its list. On a wide screen it stands at the right and stays in
 * view while the list scrolls; on a narrow one it rises from the bottom over the list. Close goes
 * back to the list as it was (Escape too).
 */
export function Inspector({
  id,
  label,
  closeHref,
  loading = false,
  children,
}: {
  /** What is open; when it changes, the panel starts again from the top. */
  id: string;
  /** Names the panel for screen readers. */
  label: string;
  closeHref: string;
  /** Standing in while what was opened is on its way (both are in the page for a moment). */
  loading?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <Link
        href={closeHref}
        scroll={false}
        aria-hidden
        tabIndex={-1}
        className="fixed inset-0 z-[60] bg-scrim/30 lg:hidden"
      />
      <aside
        id="inspector"
        key={id}
        aria-label={label}
        tabIndex={-1}
        aria-busy={loading || undefined}
        data-testid={loading ? "inspector-loading" : "inspector"}
        className={cn(
          "fixed inset-x-0 bottom-0 z-[61] max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-3xl bg-well p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lift outline-none",
          "lg:sticky lg:top-6 lg:z-auto lg:max-h-[calc(100dvh-12.5rem)] lg:w-[24rem] lg:shrink-0 lg:rounded-3xl lg:p-6 lg:shadow-none xl:w-[27rem]",
        )}
      >
        <Link
          href={closeHref}
          scroll={false}
          aria-label="Close"
          className="absolute top-4 right-4 grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-well-strong hover:text-foreground"
        >
          <X className="size-4.5" aria-hidden />
        </Link>
        {children}
      </aside>
      <InspectorKeys closeHref={closeHref} openId={id} />
    </>
  );
}

/** A group of things in the panel under a small heading. */
export function Section({
  title,
  aside,
  children,
  className,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border-t pt-4 pb-5 first:border-t-0 first:pt-0 last:pb-0", className)}>
      {title ? (
        <div className="mb-2.5 flex min-h-7 items-center justify-between gap-3">
          <h3 className="text-xs text-muted-foreground">{title}</h3>
          {aside}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Label left, value right, one under the other. */
export function Facts({ children }: { children: ReactNode }) {
  return <dl className="flex flex-col gap-2 text-sm">{children}</dl>;
}

export function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right wrap-anywhere">{children}</dd>
    </div>
  );
}

/** The panel while what was opened is on its way. */
export function InspectorLoading({ closeHref }: { closeHref: string }) {
  return (
    <Inspector id="loading" label="Loading" closeHref={closeHref} loading>
      <div className="flex animate-pulse flex-col gap-3 pr-10">
        <div className="h-3 w-24 rounded-full bg-well-strong" />
        <div className="h-6 w-48 rounded-full bg-well-strong" />
        <div className="h-3 w-36 rounded-full bg-well-strong" />
        <div className="mt-4 h-10 w-full rounded-full bg-well-strong" />
      </div>
    </Inspector>
  );
}
