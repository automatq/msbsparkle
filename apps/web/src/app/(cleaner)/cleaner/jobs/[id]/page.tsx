import Image from "next/image";
import { ArrowLeft, MapPin } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Checklist,
  OfferButtons,
  PhotoUpload,
  ProgressButtons,
} from "@/components/cleaner/job-actions";
import { RoomStrip, homeBlocks } from "@/components/marketing/room-strip";
import { buttonVariants } from "@/components/ui/button";
import { StatusWord } from "@/components/ui/status-word";
import { currentCleaner } from "@/modules/cleaner/current";
import { getJobDetail } from "@/modules/cleaner/service";
import { serviceHue } from "@/modules/marketing/hues";
import { formatInZone } from "@/modules/shared/dates";

export const dynamic = "force-dynamic";

export default async function CleanerJobPage({ params }: PageProps<"/cleaner/jobs/[id]">) {
  const cleaner = await currentCleaner();
  if (!cleaner) notFound();
  const { id } = await params;
  const detail = await getJobDetail(cleaner, id);
  if (!detail) notFound();
  const { assignment: a, job, can } = detail;
  const addr = job.addressSnapshot as {
    line1: string;
    line2?: string | null;
    city: string;
    postalCode: string;
    entryInstructions?: string | null;
    parkingInstructions?: string | null;
  };
  const mapsQ = encodeURIComponent(`${addr.line1}, ${addr.city} ${addr.postalCode}`);
  const extras = job.extras as { slug: string; qty: number }[];
  const teammates = job.assignments.filter((x) => x.cleanerId !== cleaner.cleanerId);
  // Same rules the server enforces: buttons only appear when the action would be accepted.
  const active = can.isOpen;

  const hue = serviceHue(job.service.slug);
  const notes = [
    ["Entry", addr.entryInstructions],
    ["Parking", addr.parkingInstructions],
    ["Customer", job.customerNotes],
    ["Dispatch", job.internalNotes],
  ].filter((n): n is [string, string] => !!n[1]);

  return (
    <div data-hue={hue} className="space-y-12">
      <div>
        <Link
          href="/cleaner"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Today
        </Link>
        <h1 className="mt-4 text-4xl font-semibold sm:text-5xl">
          {formatInZone(job.scheduledStartAt, job.timezone, "EEEE, MMM d")}
          <span className="narrow block text-muted-foreground">
            {job.windowStartLocal}–{job.windowEndLocal}
          </span>
        </h1>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <StatusWord status={job.status} />
          <span className="narrow">{job.booking.bookingNumber}</span>
          <span>~{Math.round((job.estimatedMinutes / 60) * 10) / 10}h</span>
          {teammates.length ? (
            <span>with {teammates.map((t) => t.cleaner.firstName).join(", ")}</span>
          ) : null}
        </p>
      </div>

      {can.canRespond ? <OfferButtons jobId={job.id} /> : null}
      {active ? (
        <ProgressButtons
          jobId={job.id}
          canGoEnRoute={can.canGoEnRoute}
          checkedIn={!!a.checkInAt}
          checkedOut={!!a.checkOutAt}
        />
      ) : null}
      {job.status === "COMPLETED" ? (
        <p className="wide text-xl font-semibold text-success">
          Done{" "}
          <span className="font-normal text-muted-foreground">
            {job.completedAt ? formatInZone(job.completedAt, job.timezone, "MMM d, h:mm a") : ""}
          </span>
        </p>
      ) : null}

      <section>
        <h2 className="text-2xl font-semibold">Where</h2>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4 border-t border-foreground pt-4">
          <div>
            <p className="wide text-xl font-semibold">
              {addr.line1}
              {addr.line2 ? `, ${addr.line2}` : ""}
            </p>
            <p className="text-muted-foreground">
              {addr.city} <span className="narrow">{addr.postalCode}</span>
            </p>
          </div>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${mapsQ}`}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "secondary" })}
          >
            <MapPin aria-hidden />
            Open in Maps
          </a>
        </div>
        {notes.length ? (
          <dl className="mt-4">
            {notes.map(([k, v]) => (
              <div key={k} className="grid gap-1 border-t py-3 sm:grid-cols-[7rem_1fr]">
                <dt className="text-sm text-muted-foreground">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {can.canSeeCustomer ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {job.customer.firstName} {job.customer.lastName} ·{" "}
            <a href={`tel:${job.customer.phone}`} className="text-foreground underline">
              {job.customer.phone}
            </a>
          </p>
        ) : null}
      </section>

      <section>
        <h2 className="text-2xl font-semibold">
          {job.service.name}
          {job.isFirstCleanUpgrade ? " · first-clean upgrade" : ""}
        </h2>
        <RoomStrip
          hue={hue}
          blocks={homeBlocks({
            bedrooms: job.bedrooms,
            bathrooms: Number(job.bathrooms),
            extras: extras.length,
          })}
          className="mt-4"
        />
        <p className="mt-3 text-muted-foreground">
          {job.bedrooms} bed · {job.bathrooms.toString()} bath
          {job.sqft ? ` · ${job.sqft} sq ft` : ""}
        </p>
        {extras.length ? (
          <p className="text-muted-foreground">
            Extras:{" "}
            {extras
              .map((e) => `${e.slug.replaceAll("-", " ")}${e.qty > 1 ? ` ×${e.qty}` : ""}`)
              .join(", ")}
          </p>
        ) : null}
      </section>

      {job.checklist.length ? (
        <section>
          <h2 className="text-2xl font-semibold">Checklist</h2>
          <Checklist
            jobId={job.id}
            editable={can.canEditChecklist}
            items={job.checklist.map((i) => ({
              id: i.id,
              section: i.section,
              label: i.label,
              done: !!i.completedAt,
              requiresPhoto: i.requiresPhoto,
            }))}
          />
        </section>
      ) : null}

      {can.canSeePhotos ? (
        <section>
          <h2 className="text-2xl font-semibold">Photos</h2>
          <div className="mt-4 border-t border-foreground pt-4">
            {job.photos.length ? (
              <div className="mb-3 grid grid-cols-3 gap-2">
                {job.photos.map((p) => (
                  <a key={p.id} href={p.url} target="_blank" rel="noreferrer">
                    <Image
                      src={p.url}
                      alt={p.kind}
                      width={300}
                      height={300}
                      unoptimized
                      className="aspect-square w-full rounded-xl object-cover"
                    />
                    <span className="text-xs text-muted-foreground">
                      {p.kind.charAt(0) + p.kind.slice(1).toLowerCase()}
                    </span>
                  </a>
                ))}
              </div>
            ) : null}
            {can.canAddPhotos ? (
              <div className="grid grid-cols-3 gap-2">
                <PhotoUpload jobId={job.id} kind="BEFORE" />
                <PhotoUpload jobId={job.id} kind="AFTER" />
                <PhotoUpload jobId={job.id} kind="ISSUE" />
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
