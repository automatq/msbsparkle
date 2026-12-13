import { Bar } from "@/components/marketing/site-bar";
import { PortalHeader } from "@/components/portal/portal-header";
import { signOut } from "@/modules/auth/config";
import { requireRole } from "@/modules/auth/session";

export default async function CustomerLayout({ children }: LayoutProps<"/">) {
  const ctx = await requireRole("/login");

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <div className="flex min-h-screen flex-col">
      <PortalHeader>
        <span className="hidden truncate sm:inline">{ctx.email}</span>
        <form action={logout}>
          <button type="submit" className="transition-colors hover:text-foreground">
            Sign out
          </button>
        </form>
      </PortalHeader>
      {/* The bottom padding keeps the last line clear of the bar. */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pt-4 pb-32">{children}</main>
      <Bar
        label="Account"
        links={[
          { href: "/account", label: "Visits", exact: true },
          { href: "/account/payment", label: "Payment" },
          { href: "/account/settings", label: "Settings" },
        ]}
        action={{ href: "/account/rebook", label: "Book a clean", compact: true }}
      />
    </div>
  );
}
