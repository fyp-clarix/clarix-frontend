"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { OrganizationParticipation } from "@/lib/api";
import { Loader2Icon } from "lucide-react";
import { useState } from "react";

type DeclineInvitationDialogProps = {
  /** The invitation to decline; null keeps the dialog closed. */
  invitation: OrganizationParticipation | null;
  pending: boolean;
  onClose: () => void;
  onConfirm: (invitation: OrganizationParticipation) => void;
};

/** Confirms declining. The invitation stays as history; the organization can be invited again. */
export function DeclineInvitationDialog({
  invitation,
  pending,
  onClose,
  onConfirm,
}: DeclineInvitationDialogProps) {
  // Keep the last invitation so the title doesn't empty while the dialog fades out
  const [shown, setShown] = useState(invitation);
  if (invitation && invitation !== shown) setShown(invitation);

  return (
    <AlertDialog
      open={invitation !== null}
      onOpenChange={(open) => !open && !pending && onClose()}
    >
      <AlertDialogContent className="rounded-sm sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-heading text-2xl leading-tight font-extrabold uppercase">
            Decline {shown?.event.title}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {shown?.role === "LEAD"
              ? "The event stays waiting for a lead, and the system administrator can invite another organization."
              : "Your organization won't take part. The event's lead can invite you again later."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="rounded-b-sm">
          <AlertDialogCancel className="rounded-sm" disabled={pending}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            className="rounded-sm"
            disabled={pending}
            onClick={() => invitation && onConfirm(invitation)}
          >
            {pending && (
              <Loader2Icon
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            )}
            Decline
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
