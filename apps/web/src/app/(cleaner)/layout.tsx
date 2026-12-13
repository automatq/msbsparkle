import { Bar } from "@/components/marketing/site-bar";
import { PortalHeader } from "@/components/portal/portal-header";
import { currentCleaner } from "@/modules/cleaner/current";

export default async function CleanerLayout({ children }: LayoutProps<"/">) {
  const cleaner = await currentCleaner();
  return (
    <div className="flex min-h-screen flex-col">
      <PortalHeader>{cleaner ? <span>{cleaner.firstName}</span> : null}</PortalHeader>
      {/* The bottom padding keeps the last line clear of the bar. */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 pt-2 pb-32">
        {cleaner ? (
          children
        ) : (
          <p className="font-medium text-destructive">
            This login has no active cleaner profile. Ask your dispatcher.
          </p>
        )}
      </main>
      <Bar
        label="Cleaner"
        home="/cleaner"
        links={[
          { href: "/cleaner", label: "Today", exact: true },
          { href: "/cleaner/earnings", label: "Earnings" },
          { href: "/cleaner/availability", label: "Availability" },
        ]}
      />
    </div>
  );
}
