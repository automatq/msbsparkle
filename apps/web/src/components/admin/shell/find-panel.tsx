"use client";

import { Command } from "cmdk";
import { CornerDownLeft, Loader2, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { FoundGroup } from "@/modules/admin/find";
import { makingsFor, pagesOf, placesFor } from "./places";

type Answer = { text: string; groups: FoundGroup[] };

const WAIT_MS = 130;

/**
 * Pick the first row, as pressing Home does. cmdk keeps whichever row was picked while the
 * results change under it, which can be one that has gone, so Enter would do nothing. Done
 * through its own key so that the input's aria-activedescendant moves too.
 */
function pickFirst(root: HTMLElement | null) {
  root?.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
}

/**
 * The bar, opened up: type a name, an email, a phone number or a booking number to find it, or
 * the name of a page to go there. Enter opens the first.
 */
export function FindPanel({
  isSuperAdmin,
  onClose,
}: {
  isSuperAdmin: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState<Answer>({ text: "", groups: [] });
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const wanted = text.trim();
  const waiting = wanted !== "" && answer.text !== wanted && !failed;

  useEffect(() => {
    if (!wanted) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        // In the body, not the address: what is typed here is private.
        const response = await fetch("/admin/find", {
          method: "POST",
          signal: controller.signal,
          headers: { accept: "application/json", "content-type": "application/json" },
          body: JSON.stringify({ q: wanted }),
        });
        // A session that has ended is answered with the sign-in page.
        const isJson = response.headers.get("content-type")?.includes("application/json");
        if (!response.ok || !isJson) throw new Error("no answer");
        const found: { groups: FoundGroup[] } = await response.json();
        setAnswer({ text: wanted, groups: found.groups });
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, WAIT_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [wanted]);

  const matches = (label: string) => label.toLowerCase().includes(wanted.toLowerCase());
  const pages = wanted
    ? placesFor(isSuperAdmin).flatMap((place) =>
        pagesOf(place, isSuperAdmin)
          .filter((page) => matches(page.label) || matches(place.label))
          .map((page) => ({
            ...page,
            detail: page.label === place.label ? null : place.label,
          })),
      )
    : [];
  const makes = makingsFor(isSuperAdmin).filter(
    (m) => !wanted || matches(`new ${m.label}`) || matches(`add ${m.label}`),
  );
  const groups = answer.text === wanted ? answer.groups : [];

  function go(href: string) {
    onClose();
    router.push(href);
  }

  // When results arrive, the first is picked, so Enter opens it.
  useEffect(() => {
    pickFirst(root.current);
  }, [answer]);

  const nothing =
    wanted && !waiting && !failed && groups.length + pages.length + makes.length === 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Find"
      // Nothing else in here takes the focus, so it stays in the box.
      onKeyDown={(event) => {
        if (event.key === "Tab") event.preventDefault();
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <Command ref={root} shouldFilter={false} loop label="Find" className="flex flex-col-reverse">
        <div className="flex h-14 items-center gap-3 border-t border-bar-raised px-5">
          {waiting ? (
            <Loader2 className="size-4.5 shrink-0 animate-spin text-bar-muted" aria-hidden />
          ) : (
            <Search className="size-4.5 shrink-0 text-bar-muted" aria-hidden />
          )}
          <Command.Input
            autoFocus
            value={text}
            onValueChange={setText}
            placeholder="Find a booking, customer, cleaner or page…"
            className="h-full min-w-0 flex-1 bg-transparent text-base text-bar-foreground outline-none placeholder:text-bar-muted"
          />
          <kbd className="narrow font-sans text-xs text-bar-muted">esc</kbd>
        </div>
        <Command.List className="max-h-[min(26rem,60dvh)] scroll-py-2 overflow-y-auto overscroll-contain p-2 [scrollbar-color:var(--bar-raised)_transparent]">
          {failed ? (
            <p className="px-3 py-6 text-sm text-bar-muted">
              We couldn&apos;t look that up. Check your connection; if you&apos;ve been away a
              while, reload the page and sign in.
            </p>
          ) : null}
          {nothing ? (
            <p className="px-3 py-6 text-sm text-bar-muted">Nothing matches “{wanted}”.</p>
          ) : null}

          {groups.map((group) => (
            <Command.Group key={group.label} heading={group.label} className={groupClass}>
              {group.items.map((item) => (
                <Row key={item.id} id={`${group.label}-${item.id}`} onSelect={() => go(item.href)}>
                  <span
                    data-hue={item.hue}
                    className="h-7 w-1.5 shrink-0 rounded-sm bg-bar-raised data-hue:bg-hue"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{item.title}</span>
                    <span className="block truncate text-xs text-bar-muted">{item.detail}</span>
                  </span>
                </Row>
              ))}
            </Command.Group>
          ))}

          {pages.length > 0 ? (
            <Command.Group heading="Go to" className={groupClass}>
              {pages.map((page) => (
                <Row key={page.href} id={`go-${page.href}`} onSelect={() => go(page.href)}>
                  <CornerDownLeft className="size-4 shrink-0 text-bar-muted" aria-hidden />
                  <span>
                    {page.label}
                    {page.detail ? <span className="text-bar-muted"> in {page.detail}</span> : null}
                  </span>
                </Row>
              ))}
            </Command.Group>
          ) : null}

          {makes.length > 0 ? (
            <Command.Group heading="New" className={groupClass}>
              {makes.map((m) => (
                <Row key={m.href} id={`new-${m.href}`} onSelect={() => go(m.href)}>
                  <Plus className="size-4 shrink-0 text-bar-muted" aria-hidden />
                  {m.label}
                </Row>
              ))}
            </Command.Group>
          ) : null}

          {!wanted ? (
            <p className="px-3 pt-3 pb-2 text-xs text-bar-muted">
              Type a name, an email, a phone number or a booking number, or the page you want.
            </p>
          ) : null}
        </Command.List>
      </Command>
    </div>
  );
}

const groupClass =
  "**:[[cmdk-group-heading]]:px-3 **:[[cmdk-group-heading]]:pt-3 **:[[cmdk-group-heading]]:pb-1 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:text-bar-muted";

function Row({
  id,
  onSelect,
  children,
}: {
  id: string;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <Command.Item
      value={id}
      onSelect={onSelect}
      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-3 py-1.5 text-sm outline-none data-[selected=true]:bg-bar-raised"
    >
      {children}
    </Command.Item>
  );
}
