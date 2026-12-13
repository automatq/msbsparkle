import { Badge, type MantineColor } from "@mantine/core";

const COLORS: Record<string, MantineColor> = {
  PENDING: "yellow",
  ACTIVE: "teal",
  PAUSED: "yellow",
  CONFIRMED: "blue",
  ASSIGNED: "indigo",
  EN_ROUTE: "violet",
  IN_PROGRESS: "cyan",
  COMPLETED: "teal",
  CANCELLED: "gray",
  SKIPPED: "gray",
  NO_SHOW: "red",
  UNPAID: "gray",
  AUTHORIZED: "cyan",
  PAID: "teal",
  FAILED: "red",
  WAIVED: "gray",
  REFUNDED: "orange",
  PARTIALLY_REFUNDED: "orange",
  CAPTURED: "teal",
  REQUIRES_ACTION: "yellow",
  FAILED_FINAL: "red",
  CANCELED: "gray",
  DISPUTED: "red",
  DRAFT: "yellow",
  PUBLISHED: "teal",
  ARCHIVED: "gray",
  SUCCEEDED: "teal",
  ONBOARDING: "yellow",
  INACTIVE: "gray",
  SUSPENDED: "red",
  REQUESTED: "yellow",
  APPROVED: "teal",
  DENIED: "gray",
  CLEARED: "teal",
  EXPIRED: "orange",
};

/** Booking, job, payment, charge, cleaner and time-off statuses as Mantine badges (Mantine pages; others use StatusBadge). */
export function StatusPill({ status }: { status: string }) {
  return (
    <Badge color={COLORS[status] ?? "gray"} variant="light" radius="sm" tt="none" fw={500}>
      {status
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(/^./, (c) => c.toUpperCase())}
    </Badge>
  );
}
