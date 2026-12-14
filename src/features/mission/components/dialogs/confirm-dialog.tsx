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
import type { ReactNode } from "react";

type ConfirmDialogProps = {
  open: boolean;
  title: ReactNode;
  description: ReactNode;
  /** Extra detail under the description, such as what is being accepted. */
  children?: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

/** A plain yes-or-no step: accept, reject or withdraw a proposal. It can't be dismissed while the action runs. */
export function ConfirmDialog({
  open,
  title,
  description,
  children,
  confirmLabel,
  destructive,
  pending,
  onClose,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => !next && !pending && onClose()}
    >
      <AlertDialogContent className="rounded-sm sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-heading text-2xl leading-tight font-extrabold uppercase">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter className="rounded-b-sm">
          <AlertDialogCancel className="rounded-sm" disabled={pending}>
            Back
          </AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            className="rounded-sm"
            disabled={pending}
            onClick={(event) => {
              // Stay open until the action settles; the caller closes it.
              event.preventDefault();
              onConfirm();
            }}
          >
            {pending && (
              <Loader2Icon
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            )}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
