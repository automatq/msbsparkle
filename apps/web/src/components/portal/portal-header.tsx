import type { ReactNode } from "react";
import { Brand } from "@/components/marketing/site-header";

/** The top of the customer's and the cleaner's pages: the name, and who is signed in. */
export function PortalHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="mx-auto flex h-20 w-full max-w-5xl items-center justify-between gap-4 px-6">
      <Brand />
      <div className="flex min-w-0 items-center gap-4 text-sm text-muted-foreground">
        {children}
      </div>
    </header>
  );
}
