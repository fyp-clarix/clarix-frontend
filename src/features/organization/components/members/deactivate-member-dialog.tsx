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
import { Loader2Icon } from "lucide-react";
import { useState } from "react";
import type { Member } from "@/lib/api";

type DeactivateMemberDialogProps = {
  /** The member to deactivate; null keeps the dialog closed. */
  member: Member | null;
  pending: boolean;
  onClose: () => void;
  onConfirm: (member: Member) => void;
};

/** Confirms removing a member from the organization; the row stays as history. */
export function DeactivateMemberDialog({
  member,
  pending,
  onClose,
  onConfirm,
}: DeactivateMemberDialogProps) {
  // Keep the last member so the title doesn't empty while the dialog fades out
  const [shown, setShown] = useState(member);
  if (member && member !== shown) setShown(member);

  return (
    <AlertDialog
      open={member !== null}
      onOpenChange={(open) => !open && !pending && onClose()}
    >
      <AlertDialogContent className="rounded-sm sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-heading text-2xl leading-tight font-extrabold uppercase">
            Deactivate {shown?.displayName}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            They&apos;ll lose access to this workspace and move to Former
            members.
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
            onClick={() => member && onConfirm(member)}
          >
            {pending && (
              <Loader2Icon
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            )}
            Deactivate
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
