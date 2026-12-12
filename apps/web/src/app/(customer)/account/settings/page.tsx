import { AddressNotesForm, ProfileForm } from "@/components/customer/panels";
import { requireRole } from "@/modules/auth/session";
import { customerForCtx } from "@/modules/customer/queries";
import { prisma } from "@/modules/db/client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await requireRole("/login");
  const customer = await customerForCtx(ctx);
  const addresses = await prisma.address.findMany({
    where: { customerId: customer.id, archivedAt: null },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  return (
    <div className="space-y-16">
      <section>
        <h1 className="text-5xl font-semibold sm:text-6xl">Settings</h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">
          Signed in as {customer.email}. Booking confirmations and reminders are always sent.
        </p>
        <div className="mt-10 max-w-2xl border-t border-foreground pt-6">
          <ProfileForm
            initial={{
              firstName: customer.firstName,
              lastName: customer.lastName,
              phone: customer.phone ?? "",
              marketingOptIn: customer.marketingOptIn,
              smsOptOut: customer.smsOptOut,
            }}
          />
        </div>
      </section>
      {addresses.map((a) => (
        <section key={a.id}>
          <h2 className="text-2xl font-semibold">
            {a.line1}, {a.city} <span className="narrow">{a.postalCode}</span>
          </h2>
          <div className="mt-5 max-w-2xl border-t border-foreground pt-6">
            <AddressNotesForm
              addressId={a.id}
              initial={{
                entryInstructions: a.entryInstructions ?? "",
                parkingInstructions: a.parkingInstructions ?? "",
                pets: a.pets ?? "",
              }}
            />
          </div>
        </section>
      ))}
    </div>
  );
}
