import Link from "next/link";
import { AddCard } from "@/components/customer/add-card";
import { DefaultCardButton } from "@/components/customer/panels";
import { buttonVariants } from "@/components/ui/button";
import { StatusWord } from "@/components/ui/status-word";
import { requireRole } from "@/modules/auth/session";
import { customerForCtx } from "@/modules/customer/queries";
import { prisma } from "@/modules/db/client";
import { isStripeConfigured } from "@/modules/payments/stripe";
import { formatCents } from "@/modules/shared/money";
import { locale } from "@/modules/shared/country";

export const dynamic = "force-dynamic";

export default async function PaymentPage() {
  const ctx = await requireRole("/login");
  const customer = await customerForCtx(ctx);
  const [cards, charges] = await Promise.all([
    prisma.paymentMethod.findMany({
      where: { customerId: customer.id, status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
    }),
    prisma.charge.findMany({
      where: { customerId: customer.id },
      include: { job: { include: { booking: { include: { service: true } } } }, refunds: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);
  return (
    <div className="space-y-16">
      <section>
        <h1 className="text-5xl font-semibold sm:text-6xl">Payment</h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">
          Your card is charged after each visit is completed. Nothing is charged up front.
        </p>
        <ul className="mt-10 border-t border-foreground">
          {cards.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b py-4">
              <span className="flex-1">
                <span className="font-semibold">
                  {c.brand} •••• <span className="narrow">{c.last4}</span>
                </span>
                <span className="text-muted-foreground">
                  {" "}
                  · expires{" "}
                  <span className="narrow">
                    {c.expMonth}/{c.expYear}
                  </span>
                </span>
              </span>
              {customer.defaultPaymentMethodId === c.id ? (
                <span className="text-sm text-muted-foreground">Default</span>
              ) : (
                <DefaultCardButton paymentMethodId={c.id} />
              )}
            </li>
          ))}
          {cards.length === 0 ? (
            <li className="border-b py-4 text-muted-foreground">No card on file.</li>
          ) : null}
        </ul>
        <div className="mt-6 max-w-xl">
          <AddCard configured={isStripeConfigured()} />
        </div>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Receipts</h2>
        <ul className="mt-5 border-t border-foreground">
          {charges.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b py-3.5">
              <span className="min-w-0 flex-1">
                <span className="font-medium">{c.createdAt.toLocaleDateString(locale)}</span>
                <span className="text-muted-foreground">
                  {" "}
                  ·{" "}
                  {c.type === "SERVICE"
                    ? (c.job?.booking.service.name ?? "Cleaning")
                    : c.type.replaceAll("_", " ").toLowerCase()}
                  {c.job ? ` · ${c.job.booking.bookingNumber}` : ""}
                </span>
              </span>
              <span className="narrow">{formatCents(c.amountCents)}</span>
              <StatusWord status={c.status} className="w-36 justify-end" />
              {c.status === "REQUIRES_ACTION" ? (
                <Link href={`/account/pay/${c.id}`} className={buttonVariants({ size: "sm" })}>
                  Confirm
                </Link>
              ) : null}
            </li>
          ))}
          {charges.length === 0 ? (
            <li className="border-b py-4 text-muted-foreground">No charges yet.</li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}
