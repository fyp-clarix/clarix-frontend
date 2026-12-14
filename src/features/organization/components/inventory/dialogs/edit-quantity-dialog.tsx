"use client";

import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { TextField } from "@/features/auth/components/form-parts";
import { ApiError, errorMessage, type InventoryItem } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { quantityFormSchema, type QuantityValues } from "../../../form-schemas";

type EditQuantityDialogProps = {
  /** The row to edit; null keeps the dialog closed. */
  row: InventoryItem | null;
  onClose: () => void;
  onSubmit: (row: InventoryItem, availableQuantity: string) => Promise<void>;
  onReload: () => void;
};

/** Changes a row's quantity, the only editable field. */
export function EditQuantityDialog({
  row,
  onClose,
  onSubmit,
  onReload,
}: EditQuantityDialogProps) {
  // Keep the last row so the text doesn't empty while the dialog fades out
  const [shown, setShown] = useState(row);
  if (row && row !== shown) setShown(row);

  const form = useForm<QuantityValues>({
    resolver: zodResolver(quantityFormSchema),
    defaultValues: { availableQuantity: "" },
  });
  const { reset } = form;

  useEffect(() => {
    if (row) reset({ availableQuantity: row.availableQuantity });
  }, [row, reset]);

  async function submit(values: QuantityValues) {
    if (!row) return;
    try {
      await onSubmit(row, values.availableQuantity);
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        form.setError("root", { message: error.messages[0] });
      } else if (error instanceof ApiError && error.status === 400) {
        form.setError("availableQuantity", { message: error.messages[0] });
      } else {
        toast.error(
          errorMessage(error, "Couldn't update the quantity. Try again."),
        );
      }
    }
  }

  return (
    <FormDialog
      open={row !== null}
      onClose={onClose}
      title="Edit quantity"
      description={
        shown &&
        `${shown.name} (${shown.category.name}) in ${shown.unit} at ${shown.location.name}`
      }
      submitLabel="Save quantity"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      rootAction={
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 rounded-sm"
          onClick={onReload}
        >
          Reload
        </Button>
      }
      onSubmit={form.handleSubmit(submit)}
    >
      <TextField
        control={form.control}
        name="availableQuantity"
        label={shown ? `Quantity (${shown.unit})` : "Quantity"}
        inputMode="decimal"
        autoComplete="off"
        hint="Up to 3 decimal places."
      />
    </FormDialog>
  );
}
