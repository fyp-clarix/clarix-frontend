"use client";

import { FormDialog } from "@/components/forms/form-dialog";
import { TextField } from "@/features/auth/components/form-parts";
import { ApiError, applyFieldErrors, errorMessage } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { TOKEN_SYMBOL } from "@/lib/token-amount";
import { IdCardIcon } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { KYC_NOTE } from "../../constants";
import { addFundsSchema, type AddFundsValues } from "../../form-schemas";

type AddFundsDialogProps = {
  open: boolean;
  onClose: () => void;
  /** Opens Transak's window blank, in the submit click itself; onAbort closes it again if the form is invalid. */
  onPrepare: () => void;
  onAbort: () => void;
  /** Starts the on-ramp and opens Transak's window. */
  onStart: (fiatAmount: string) => Promise<void>;
};

/** Buy tokens (shown as USDC) in MYR through Transak staging. A toast follows the order until it settles. */
export function AddFundsDialog({
  open,
  onClose,
  onPrepare,
  onAbort,
  onStart,
}: AddFundsDialogProps) {
  const form = useForm<AddFundsValues>({
    resolver: zodResolver(addFundsSchema),
    defaultValues: { fiatAmount: "" },
  });
  const { reset, setError } = form;

  useEffect(() => {
    if (open) reset({ fiatAmount: "" });
  }, [open, reset]);

  async function submit(values: AddFundsValues) {
    try {
      await onStart(values.fiatAmount.trim());
      onClose();
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 409 || error.status === 503)
      )
        setError("root", {
          message: errorMessage(error, "Couldn't start the payment."),
        });
      else if (applyFieldErrors(error, setError, ["fiatAmount"]).length)
        toast.error(
          errorMessage(error, "Couldn't start the payment. Try again."),
        );
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Add funds"
      description={`Pay in the payment window. The ${TOKEN_SYMBOL} arrives in this wallet once the payment completes.`}
      submitLabel="Continue to payment"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={(event) => {
        onPrepare();
        void form.handleSubmit(submit, onAbort)(event);
      }}
    >
      <TextField
        control={form.control}
        name="fiatAmount"
        label="Amount (MYR)"
        inputMode="decimal"
        autoComplete="off"
        placeholder="100.00"
        hint={`The ${TOKEN_SYMBOL} you get is quoted after fees.`}
      />
      <p className="flex gap-2 text-xs text-muted-foreground">
        <IdCardIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {KYC_NOTE}
      </p>
    </FormDialog>
  );
}
