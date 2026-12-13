"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * The keyboard for the inspector: opened from the keyboard, the panel takes the focus (and
 * gives it back to the row when closed); Escape closes it, unless a menu or dialog open on top
 * of the page has the first claim.
 */
export function InspectorKeys({ closeHref, openId }: { closeHref: string; openId: string }) {
  const router = useRouter();
  const pickedFrom = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const panel = document.getElementById("inspector");
    const active = document.activeElement;
    if (
      panel &&
      active instanceof HTMLElement &&
      active.matches("a:focus-visible, button:focus-visible") &&
      !panel.contains(active)
    ) {
      pickedFrom.current = active;
      panel.focus({ preventScroll: true });
    }
  }, [openId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      // Mantine keeps closed dropdowns in the page, so only ones on screen count.
      const overlays = document.querySelectorAll("[role=dialog], [role=menu], [role=listbox]");
      if ([...overlays].some((el) => el.getClientRects().length > 0)) return;
      router.replace(closeHref, { scroll: false });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeHref, router]);

  // Closed: back to the row it was opened from, if it is still there.
  useEffect(
    () => () => {
      const from = pickedFrom.current;
      if (from?.isConnected) from.focus({ preventScroll: true });
    },
    [],
  );

  return null;
}
