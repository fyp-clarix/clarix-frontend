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
import { ApiError, type AdminAccountRow } from "@/lib/api";
import { Loader2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useAccountStatusChange } from "../../queries";

export type StatusAction = "suspend" | "reactivate";

/** The account and what to do with it; null keeps the dialog closed. */
export type StatusRequest = {
  account: AdminAccountRow;
  action: StatusAction;
} | null;

const COPY = {
  suspend: {
    title: "Suspend",
    body: "They'll be signed out everywhere and won't be able to sign in until you reactivate the account.",
    confirm: "Suspend account",
    done: "suspended",
    conflict: "That account is no longer active.",
  },
  reactivate: {
    title: "Reactivate",
    body: "They'll be able to sign in again. Their earlier sessions stay signed out.",
    confirm: "Reactivate account",
    done: "reactivated",
    conflict: "That account is no longer suspended.",
  },
} as const;

function failureMessage(action: StatusAction, error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 403) return "You can't change this account.";
    if (error.status === 404) return "That account no longer exists.";
    if (error.status === 409) return COPY[action].conflict;
  }
  return `Couldn't ${action} the account. Try again.`;
}

/** Confirms suspending or reactivating an account. */
export function StatusDialog({
  request,
  onClose,
}: {
  request: StatusRequest;
  onClose: () => void;
}) {
  // Keep the last request so the text doesn't empty while the dialog fades out
  const [shown, setShown] = useState(request);
  if (request && request !== shown) setShown(request);

  const action = shown?.action ?? "suspend";
  const copy = COPY[action];
  const suspend = useAccountStatusChange("suspend");
  const reactivate = useAccountStatusChange("reactivate");
  const mutation = action === "suspend" ? suspend : reactivate;

  function confirm() {
    if (!request) return;
    const { account } = request;
    mutation.mutate(account.id, {
      onSuccess: () => toast.success(`${account.displayName} ${copy.done}`),
      onError: (error) => toast.error(failureMessage(action, error)),
      onSettled: onClose,
    });
  }

  return (
    <AlertDialog
      open={request !== null}
      onOpenChange={(open) => !open && !mutation.isPending && onClose()}
    >
      <AlertDialogContent className="rounded-sm sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-heading text-2xl leading-tight font-extrabold uppercase">
            {copy.title} {shown?.account.displayName}?
          </AlertDialogTitle>
          <AlertDialogDescription>{copy.body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            className="rounded-sm"
            disabled={mutation.isPending}
          >
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            variant={action === "suspend" ? "destructive" : "default"}
            className="rounded-sm"
            disabled={mutation.isPending}
            onClick={confirm}
          >
            {mutation.isPending && (
              <Loader2Icon
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            )}
            {copy.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
