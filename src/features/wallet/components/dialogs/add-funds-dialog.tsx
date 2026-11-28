"use client";

import { FormDialog } from "@/components/forms/form-dialog";
import { TextField } from "@/features/auth/components/form-parts";
import { ApiError, applyFieldErrors, errorMessage } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { FlaskConicalIcon } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { SIMULATION_NOTE } from "../../constants";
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

/** Buy TRNSK in MYR through Transak staging. The TRNSK arrives once Transak delivers it. */
export function AddFundsDialog({ open, onClose, onPrepare, onAbort, onStart }: AddFundsDialogProps) {
  const form = useForm<AddFundsValues>({ resolver: zodResolver(addFundsSchema), defaultValues: { fiatAmount: "" } });
  const { reset, setError } = form;

  useEffect(() => {
    if (open) reset({ fiatAmount: "" });
  }, [open, reset]);

  async function submit(values: AddFundsValues) {
    try {
      await onStart(values.fiatAmount.trim());
      toast.success("Complete the payment in the Transak window.");
      onClose();
    } catch (error) {
      if (error instanceof ApiError && (error.status === 409 || error.status === 503)) setError("root", { message: errorMessage(error, "Couldn't start the payment.") });
      else if (applyFieldErrors(error, setError, ["fiatAmount"]).length) toast.error(errorMessage(error, "Couldn't start the payment. Try again."));
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Add funds"
      description="Pay in Transak's window. The TRNSK arrives in this wallet once Transak delivers it."
      submitLabel="Continue to Transak"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={(event) => {
        onPrepare();
        void form.handleSubmit(submit, onAbort)(event);
      }}
    >
      <TextField control={form.control} name="fiatAmount" label="Amount (MYR)" inputMode="decimal" autoComplete="off" placeholder="100.00" hint="Transak quotes the TRNSK you get, after its fee." />
      <p className="flex gap-2 border-l-2 border-primary bg-primary/5 px-3 py-2.5 text-xs text-muted-foreground">
        <FlaskConicalIcon className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
        {SIMULATION_NOTE} Test card details are shown in the Transak window.
      </p>
    </FormDialog>
  );
}
