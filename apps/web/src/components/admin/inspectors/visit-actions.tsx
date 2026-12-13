"use client";

import { assignAction, chargeNowAction } from "@/modules/admin/actions";
import { ActionButton } from "../mantine/action-button";

/**
 * Assign a suggested cleaner with one press. The key (the best eligible pick) is the big button;
 * the others are small, and ones with a conflict are forced on purpose.
 */
export function AssignButton({
  jobId,
  cleanerId,
  name,
  eligible,
  isKey = false,
}: {
  jobId: string;
  cleanerId: string;
  name: string;
  eligible: boolean;
  isKey?: boolean;
}) {
  return (
    <ActionButton
      action={() => assignAction(jobId, cleanerId, !eligible)}
      testId={isKey ? "inspector-key" : `inspector-assign-${cleanerId}`}
      variant={isKey ? "filled" : eligible ? "light" : "default"}
      size={isKey ? "md" : "xs"}
      radius="xl"
      fullWidth={isKey}
    >
      {isKey ? `Assign ${name}` : eligible ? "Assign" : "Assign anyway"}
    </ActionButton>
  );
}

export function ChargeButton({ jobId, retry }: { jobId: string; retry: boolean }) {
  return (
    <ActionButton
      action={() => chargeNowAction(jobId)}
      testId="inspector-key"
      variant="filled"
      size="md"
      radius="xl"
      fullWidth
    >
      {retry ? "Retry charge" : "Charge now"}
    </ActionButton>
  );
}
