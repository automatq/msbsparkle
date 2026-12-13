import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { SeriesControls } from "@/components/customer/panels";
import { RoomStrip, homeBlocks } from "@/components/marketing/room-strip";
import { StatusWord } from "@/components/ui/status-word";
import { requireRole } from "@/modules/auth/session";
import { customerForCtx } from "@/modules/customer/queries";
import { prisma } from "@/modules/db/client";
import { serviceHue } from "@/modules/marketing/hues";
import { formatInZone } from "@/modules/shared/dates";
import { formatCents } from "@/modules/shared/money";

export const dynamic = "force-dynamic";

const FREQ: Record<string, string> = {
  ONE_TIME: "One-time",
  WEEKLY: "Weekly",
  BIWEEKLY: "Every 2 weeks",
  EVERY_4_WEEKS: "Every 4 weeks",
};

export default async function CustomerBookingPage({ params }: PageProps<"/account/bookings/[id]">) {
  const ctx = await requireRole("/login");
  const customer = await customerForCtx(ctx);
  const { id } = await params;
  const b = await prisma.booking.findUnique({
    where: { id },
    include: {
      service: true,
      window: true,
      address: true,
      region: true,
      paymentMethod: true,
      jobs: {
        orderBy: { sequenceNumber: "asc" },
        include: {
          activeQuote: true,
          assignments: { where: { status: "ACCEPTED" }, include: { cleaner: true } },
        },
      },
    },
  });
  if (!b || b.customerId !== customer.id) notFound();
  const extras = b.extras as { slug: string; qty: number }[];
  const hue = serviceHue(b.service.slug);
  return (
    <div data-hue={hue}>
      <Link
        href="/account"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Your visits
      </Link>
      <h1 className="mt-4 text-5xl font-semibold sm:text-6xl">
        {b.service.name} <StatusWord status={b.status} className="align-middle text-base" />
      </h1>
      <p className="mt-3 flex flex-wrap gap-x-5 text-muted-foreground">
        <span className="font-medium text-foreground">{FREQ[b.frequency]}</span>
        <span>{b.window.label}</span>
        <span className="narrow">{b.bookingNumber}</span>
      </p>
      <RoomStrip
        hue={hue}
        blocks={homeBlocks({
          bedrooms: b.bedrooms,
          bathrooms: Number(b.bathrooms),
          extras: extras.length,
        })}
        size="lg"
        className="mt-8"
      />
      <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <section>
          <h2 className="text-2xl font-semibold">Visits</h2>
          <ul className="mt-5 border-t border-foreground">
            {b.jobs.map((j) => (
              <li
                key={j.id}
                className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b py-3.5"
              >
                <span className="min-w-0 flex-1">
                  <span className="font-medium">
                    {formatInZone(j.scheduledStartAt, b.region.timezone, "EEE, MMM d")}
                  </span>
                  <span className="text-muted-foreground">
                    {" "}
                    · {j.windowStartLocal}
                    {j.assignments.length
                      ? ` · ${j.assignments.map((a) => a.cleaner.firstName).join(", ")}`
                      : ""}
                  </span>
                </span>
                <span className="narrow">{formatCents(j.activeQuote?.totalCents ?? 0)}</span>
                <StatusWord status={j.status} className="w-28 justify-end" />
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">
            Reschedule or cancel individual visits from{" "}
            <Link href="/account" className="text-foreground underline underline-offset-4">
              your visits
            </Link>
            . New visits are added automatically up to 8 weeks ahead.
          </p>
        </section>
        <aside className="space-y-5 rounded-3xl bg-well p-6">
          <div>
            <p className="text-sm text-muted-foreground">Where</p>
            <p className="mt-1 font-semibold">
              {b.address.line1}
              {b.address.line2 ? `, ${b.address.line2}` : ""}
            </p>
            <p className="text-muted-foreground">
              {b.address.city} {b.address.postalCode}
            </p>
          </div>
          <div className="border-t pt-5">
            <p className="text-sm text-muted-foreground">Home</p>
            <p className="mt-1">
              {b.bedrooms === 0
                ? "Studio"
                : `${b.bedrooms} ${b.bedrooms === 1 ? "bedroom" : "bedrooms"}`}{" "}
              · {b.bathrooms.toString()} {Number(b.bathrooms) === 1 ? "bathroom" : "bathrooms"}
            </p>
            {extras.length ? (
              <p className="text-muted-foreground">
                {extras.map((e) => e.slug.replaceAll("-", " ")).join(", ")}
              </p>
            ) : null}
          </div>
          <div className="border-t pt-5">
            <p className="text-sm text-muted-foreground">Card</p>
            <p className="mt-1">
              {b.paymentMethod
                ? `${b.paymentMethod.brand} •••• ${b.paymentMethod.last4}`
                : "No card on file"}
            </p>
            <Link
              href="/account/payment"
              className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Payment settings
            </Link>
          </div>
          {b.status !== "CANCELLED" && b.status !== "COMPLETED" && b.frequency !== "ONE_TIME" ? (
            <div className="border-t pt-5">
              <SeriesControls bookingId={b.id} status={b.status} />
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
