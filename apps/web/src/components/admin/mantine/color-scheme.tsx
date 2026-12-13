"use client";

import { useComputedColorScheme } from "@mantine/core";
import { useEffect } from "react";

/**
 * Keeps the Tailwind components' `.dark` class in step with Mantine's color scheme while the admin
 * is mounted, and puts the page back to light when leaving it (the public site is light-only).
 */
export function ColorSchemeSync() {
  const computed = useComputedColorScheme("light", { getInitialValueInEffect: false });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", computed === "dark");
  }, [computed]);
  useEffect(
    () => () => {
      const d = document.documentElement;
      d.classList.remove("dark");
      d.setAttribute("data-mantine-color-scheme", "light");
    },
    [],
  );
  return null;
}
