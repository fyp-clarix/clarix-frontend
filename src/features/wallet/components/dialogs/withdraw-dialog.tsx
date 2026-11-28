"use client";

import { FormDialog } from "@/components/forms/form-dialog";
import { TextField } from "@/features/auth/components/form-parts";
import { ApiError, applyFieldErrors, errorMessage } from "@/lib/api";
import { formatAmount, toTokenUnits } from "@/lib/token-amount";
import { zodResolver } from "@hookform/resolvers/zod";
import { FlaskConicalIcon } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { SIMULATION_NOTE } from "../../constants";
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

const stepClass = "grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2.5 text-sm";
const stepNumber = "grid size-6 place-items-center rounded-full bg-secondary font-mono text-[11px] font-semibold";

/** Sell TRNSK for MYR paid to a bank account. Bank details go into Transak's window; Clarix never sees them. */
export function WithdrawDialog({ open, balance, whose, onClose, onPrepare, onAbort, onStart }: WithdrawDialogProps) {
  const form = useForm<WithdrawValues>({ resolver: zodResolver(withdrawSchema), defaultValues: { tokenAmount: "" } });
  const { reset, setError } = form;

  useEffect(() => {
    if (open) reset({ tokenAmount: "" });
  }, [open, reset]);

  async function submit(values: WithdrawValues) {
    const amount = values.tokenAmount.trim();
    if (toTokenUnits(amount) > toTokenUnits(balance)) {
      onAbort();
      setError("tokenAmount", { message: `More than this wallet holds (${formatAmount(balance)} TRNSK).` });
      return;
    }
    try {
      await onStart(amount);
      toast.success("Enter the bank details in the Transak window.");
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
      description={`Turn TRNSK into MYR paid to ${whose} bank account, through Transak.`}
      submitLabel="Continue to Transak"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={(event) => {
        onPrepare();
        void form.handleSubmit(submit, onAbort)(event);
      }}
    >
      <TextField control={form.control} name="tokenAmount" label="TRNSK to withdraw" inputMode="decimal" autoComplete="off" placeholder={`Up to ${formatAmount(balance)}`} hint={`Balance ${formatAmount(balance)} TRNSK.`} />
      <ol className="grid gap-2">
        <li className={stepClass}>
          <span className={stepNumber}>1</span>
          <span>Enter {whose} bank details in Transak&apos;s window.</span>
        </li>
        <li className={stepClass}>
          <span className={stepNumber}>2</span>
          <span>
            Come back here. When the transaction says <b className="font-semibold">Ready to send TRNSK</b>, press <b className="font-semibold">Send TRNSK</b>.
          </span>
        </li>
        <li className={stepClass}>
          <span className={stepNumber}>3</span>
          <span>Transak pays out to the bank account.</span>
        </li>
      </ol>
      <p className="flex gap-2 border-l-2 border-primary bg-primary/5 px-3 py-2.5 text-xs text-muted-foreground">
        <FlaskConicalIcon className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
        {SIMULATION_NOTE}
      </p>
    </FormDialog>
  );
}
