"use client";

import { resumeBookingAction } from "@/modules/admin/actions";
import { ActionButton } from "../mantine/action-button";

/** A paused series starts again from its next visit, with one press. */
export function ResumeButton({ bookingId }: { bookingId: string }) {
  return (
    <ActionButton
      action={() => resumeBookingAction(bookingId)}
      testId="inspector-key"
      variant="filled"
      size="md"
      radius="xl"
      fullWidth
    >
      Resume the series
    </ActionButton>
  );
}
