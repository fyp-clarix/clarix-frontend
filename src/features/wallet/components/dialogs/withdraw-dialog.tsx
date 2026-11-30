"use client";

import { FormDialog } from "@/components/forms/form-dialog";
import { TextField } from "@/features/auth/components/form-parts";
import { ApiError, applyFieldErrors, errorMessage } from "@/lib/api";
import { formatAmount, TOKEN_PATTERN, TOKEN_SYMBOL, toTokenUnits } from "@/lib/token-amount";
import { zodResolver } from "@hookform/resolvers/zod";
import { IdCardIcon, TriangleAlertIcon } from "lucide-react";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { KYC_NOTE } from "../../constants";
import { withdrawSchema, type WithdrawValues } from "../../form-schemas";

type WithdrawDialogProps = {
  open: boolean;
  balance: string;
  /** "your" or "the organization's", for the copy. */
  whose: string;
  onClose: () => void;
  /** Opens Transak's window blank, in the submit click itself; onAbort closes it again if the form is invalid. */
  onPrepare: () => void;
  onAbort: () => void;
  /** Starts the off-ramp and opens Transak's window. */
  onStart: (tokenAmount: string) => Promise<void>;
};

/**
 * Sell tokens (shown as USDC) for MYR paid to a bank account. Bank details go into the payment window; Clarix never sees them. Confirming
 * is the authorisation for the one deposit the backend then sends to Transak (2026-11-30), so the dialog says so.
 */
export function WithdrawDialog({ open, balance, whose, onClose, onPrepare, onAbort, onStart }: WithdrawDialogProps) {
  const form = useForm<WithdrawValues>({ resolver: zodResolver(withdrawSchema), defaultValues: { tokenAmount: "" } });
  const { reset, setError } = form;
  const typed = useWatch({ control: form.control, name: "tokenAmount" }).trim();
  const amount = TOKEN_PATTERN.test(typed) && toTokenUnits(typed) > BigInt(0) ? `the ${formatAmount(typed)} ${TOKEN_SYMBOL}` : `this ${TOKEN_SYMBOL}`;

  useEffect(() => {
    if (open) reset({ tokenAmount: "" });
  }, [open, reset]);

  async function submit(values: WithdrawValues) {
    const amount = values.tokenAmount.trim();
    if (toTokenUnits(amount) > toTokenUnits(balance)) {
      onAbort();
      setError("tokenAmount", { message: `More than this wallet holds (${formatAmount(balance)} ${TOKEN_SYMBOL}).` });
      return;
    }
    try {
      await onStart(amount);
      onClose();
    } catch (error) {
      if (error instanceof ApiError && (error.status === 409 || error.status === 503)) setError("root", { message: errorMessage(error, "Couldn't start the withdrawal.") });
      else if (applyFieldErrors(error, setError, ["tokenAmount"]).length) toast.error(errorMessage(error, "Couldn't start the withdrawal. Try again."));
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Withdraw"
      description={`Turn ${TOKEN_SYMBOL} into MYR paid to ${whose} bank account.`}
      submitLabel="Continue to payout"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={(event) => {
        onPrepare();
        void form.handleSubmit(submit, onAbort)(event);
      }}
    >
      <TextField control={form.control} name="tokenAmount" label={`${TOKEN_SYMBOL} to withdraw`} inputMode="decimal" autoComplete="off" placeholder={`Up to ${formatAmount(balance)}`} hint={`Balance ${formatAmount(balance)} ${TOKEN_SYMBOL}.`} />
      <p className="flex gap-2 rounded-sm border border-border bg-secondary/40 px-3 py-2.5 text-sm">
        <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          After you enter {whose} bank details in the payment window, Clarix sends {amount} from this wallet for the payout. This on-chain transfer cannot be
          undone.
        </span>
      </p>
      <p className="flex gap-2 text-xs text-muted-foreground">
        <IdCardIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {KYC_NOTE}
      </p>
    </FormDialog>
  );
}
