import type { ReactNode } from "react";
import { AdminBar, type BarAccount } from "./admin-bar";
import { PlaceTabs } from "./place-tabs";

/**
 * The frame of every admin page: the work, with the pages of its place along the top, and the
 * bar along the bottom (the space under the work is for it).
 */
export function AdminShell({ children, ...account }: BarAccount & { children: ReactNode }) {
  return (
    <>
      <main id="main" className="min-h-dvh px-4 pt-6 pb-36 sm:px-8 sm:pt-8">
        <div className="max-w-[120rem]">
          <PlaceTabs isSuperAdmin={account.isSuperAdmin} />
          {children}
        </div>
      </main>
      <AdminBar account={account} />
    </>
  );
}
