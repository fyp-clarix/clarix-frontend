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
import type { ProviderOrder } from "@/lib/api";
import { formatAmount } from "@/lib/token-amount";
import { Loader2Icon } from "lucide-react";
import { useState } from "react";

type SendDepositDialogProps = {
  /** The off-ramp to send; null keeps the dialog closed. */
  order: ProviderOrder | null;
  pending: boolean;
  onClose: () => void;
  onConfirm: (order: ProviderOrder) => void;
};

/** Confirms sending an off-ramp's TRNSK to Transak: an on-chain transfer that can't be undone. */
export function SendDepositDialog({ order, pending, onClose, onConfirm }: SendDepositDialogProps) {
  // Keep the last order so the title doesn't empty while the dialog fades out.
  const [shown, setShown] = useState(order);
  if (order && order !== shown) setShown(order);
  const amount = shown?.tokenAmount ? formatAmount(shown.tokenAmount) : "";

  return (
    <AlertDialog open={order !== null} onOpenChange={(open) => !open && !pending && onClose()}>
      <AlertDialogContent className="rounded-sm sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-heading text-2xl leading-tight font-extrabold uppercase">Send {amount} TRNSK to Transak?</AlertDialogTitle>
          <AlertDialogDescription>
            This moves {amount} TRNSK from this wallet to Transak&apos;s deposit address so it can pay out. It&apos;s an on-chain transfer on Sepolia and can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="rounded-b-sm">
          <AlertDialogCancel className="rounded-sm" disabled={pending}>
            Back
          </AlertDialogCancel>
          <AlertDialogAction
            className="rounded-sm"
            disabled={pending}
            onClick={(event) => {
              // Stay open until the send settles; the caller closes it.
              event.preventDefault();
              if (order) onConfirm(order);
            }}
          >
            {pending && <Loader2Icon className="motion-safe:animate-spin" aria-hidden="true" />}
            Send TRNSK
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
