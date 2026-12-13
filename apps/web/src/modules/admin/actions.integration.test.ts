/**
 * Admin actions only touch the caller's company's records. Integration tests against the local
 * database (seeded); skipped when DATABASE_URL is unset. Server actions take ids from the
 * browser, so each is tried as a super admin of another company (who must get nothing), and
 * the cleaner edit also as the admin of another region of the same company.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Ctx } from "@/modules/auth/access";
import { cleanerFixtures } from "@/modules/cleaner/test-fixtures";
import { prisma } from "@/modules/db/client";
import {
  addBlackoutAction,
  addJobNoteAction,
  anonymizeCustomerAction,
  assignAction,
  autoAssignDayAction,
  chargeNowAction,
  resumeBookingAction,
  saveCleanerAction,
  setCapacityAction,
  updateBookingNotesAction,
  updateCustomerNotesAction,
  updateRegionAction,
  type CleanerInput,
} from "./actions";
import { saveCityAction, togglePromoAction } from "./marketing-actions";

const signedIn = vi.hoisted(() => ({ ctx: null as Ctx | null }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/modules/auth/session", async () => {
  const access =
    await vi.importActual<typeof import("@/modules/auth/access")>("@/modules/auth/access");
  return {
    ...access,
    getCtx: vi.fn(async () => {
      if (!signedIn.ctx) throw new access.UnauthorizedError();
      return signedIn.ctx;
    }),
  };
});

const enabled = !!process.env.DATABASE_URL;
const tag = `orgs${Date.now().toString(36)}`;
const fx = cleanerFixtures(tag, 6500);

const notFound = (what: string) => ({ ok: false, message: `${what} not found.` });
const noRegion = { ok: false, message: "No access to this region" };

describe.skipIf(!enabled)("admin actions stay inside the caller's company (integration)", () => {
  let own: Ctx;
  let stranger: Ctx;
  let toronto: Awaited<ReturnType<typeof torontoRegion>>;
  let calgaryId: string;
  let cleaner: Awaited<ReturnType<typeof fx.makeCleaner>>;
  let job: Awaited<ReturnType<typeof fx.makeJob>>["job"];

  const torontoRegion = () =>
    prisma.region.findFirstOrThrow({ where: { slug: "toronto" }, include: { windows: true } });
  const cleanerInput = (homeRegionId: string): CleanerInput => ({
    id: cleaner.id,
    firstName: cleaner.firstName,
    lastName: cleaner.lastName,
    email: cleaner.email,
    phone: cleaner.phone,
    homeRegionId,
    regionIds: [],
    status: "ACTIVE",
    backgroundCheckStatus: "PENDING",
    payType: "FLAT_PER_JOB",
    payRateCents: 5000,
    payPercentBps: null,
    maxJobsPerDay: 3,
    skills: [],
    availability: [],
  });

  beforeAll(async () => {
    toronto = await torontoRegion();
    calgaryId = (
      await prisma.region.findFirstOrThrow({
        where: { organizationId: toronto.organizationId, id: { not: toronto.id } },
      })
    ).id;
    own = {
      orgId: toronto.organizationId,
      userId: "test-admin",
      email: `${tag}@example.com`,
      roles: [],
      regionIds: [],
      isSuperAdmin: true,
    };
    stranger = { ...own, orgId: "another-org" };
    cleaner = await fx.makeCleaner();
    // Offered, not accepted, so the visit stays open: a customer with an open visit can't be
    // anonymized, which keeps the anonymize check below from ever erasing anything.
    ({ job } = await fx.makeJob(cleaner.id, "OFFERED", { daysAhead: 3 }));
  });
  afterAll(async () => {
    signedIn.ctx = null;
    await prisma.blackoutDate.deleteMany({ where: { reason: tag } });
    await fx.cleanup();
  });

  it("another company's super admin can't touch this company's visits, bookings or customers", async () => {
    signedIn.ctx = stranger;
    expect(await addJobNoteAction(job.id, tag)).toEqual(notFound("Visit"));
    expect(await assignAction(job.id, cleaner.id, true)).toEqual(notFound("Visit"));
    expect(await chargeNowAction(job.id)).toEqual(notFound("Visit"));
    expect(await updateBookingNotesAction(job.bookingId, tag)).toEqual(notFound("Booking"));
    expect(await resumeBookingAction(job.bookingId)).toEqual(notFound("Booking"));
    expect(await updateCustomerNotesAction(job.customerId, tag)).toEqual(notFound("Customer"));
    expect(await anonymizeCustomerAction(job.customerId)).toEqual(notFound("Customer"));

    expect(await prisma.jobEvent.count({ where: { jobId: job.id, type: "NOTE" } })).toBe(0);
    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: job.bookingId } });
    expect(booking.internalNotes).toBeNull();
    const customer = await prisma.customer.findUniqueOrThrow({ where: { id: job.customerId } });
    expect(customer.notes).toBeNull();
  });

  it("nor its regions, cleaners, promo codes or city pages", async () => {
    signedIn.ctx = stranger;
    const day = "2030-01-07";
    expect(await autoAssignDayAction(toronto.id, day)).toEqual(noRegion);
    expect(await addBlackoutAction(toronto.id, day, null, tag)).toEqual(noRegion);
    expect(await setCapacityAction(toronto.id, toronto.windows[0].id, 1, 9)).toEqual(noRegion);
    expect(
      await updateRegionAction(toronto.id, {
        name: "Hijacked",
        status: "PAUSED",
        minLeadHours: 0,
        maxAdvanceDays: 1,
        lateCancelWindowHours: 0,
        lateCancelFeeType: "FIXED",
        lateCancelFeeValue: 0,
        requireCleanerAcceptance: false,
        capacityMode: "FIXED",
      }),
    ).toEqual(noRegion);
    expect(await saveCleanerAction(cleanerInput(toronto.id))).toEqual(noRegion);

    const promo = await prisma.promoCode.findFirstOrThrow({
      where: { organizationId: own.orgId },
    });
    expect(await togglePromoAction(promo.id, !promo.active)).toEqual(notFound("Promo code"));
    const city = await prisma.city.findFirstOrThrow({
      where: { region: { organizationId: own.orgId } },
    });
    expect(await saveCityAction(city.id, { name: "Hijacked" })).toEqual(notFound("City"));

    expect(await prisma.blackoutDate.count({ where: { reason: tag } })).toBe(0);
    expect((await prisma.region.findUniqueOrThrow({ where: { id: toronto.id } })).name).toBe(
      toronto.name,
    );
    expect((await prisma.promoCode.findUniqueOrThrow({ where: { id: promo.id } })).active).toBe(
      promo.active,
    );
    expect((await prisma.city.findUniqueOrThrow({ where: { id: city.id } })).name).toBe(city.name);
  });

  it("a region admin can't move another region's cleaner into their own", async () => {
    signedIn.ctx = { ...own, isSuperAdmin: false, regionIds: [calgaryId] };
    expect(await saveCleanerAction(cleanerInput(calgaryId))).toEqual(noRegion);
    const after = await prisma.cleaner.findUniqueOrThrow({ where: { id: cleaner.id } });
    expect(after.homeRegionId).toBe(toronto.id);
  });

  it("the company's own admins still can", async () => {
    signedIn.ctx = own;
    expect(await updateBookingNotesAction(job.bookingId, tag)).toEqual({ ok: true });
    expect(await addJobNoteAction(job.id, tag)).toEqual({ ok: true });

    signedIn.ctx = { ...own, isSuperAdmin: false, regionIds: [toronto.id] };
    expect(await saveCleanerAction(cleanerInput(toronto.id))).toMatchObject({
      ok: true,
      id: cleaner.id,
    });
  });
});
