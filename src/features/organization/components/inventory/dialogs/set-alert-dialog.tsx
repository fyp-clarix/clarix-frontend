"use client";

import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { TextField } from "@/features/auth/components/form-parts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { errorMessage, type InventoryItem } from "@/lib/api";
import { formatQuantity } from "../../../lib/inventory-stock";
import {
  thresholdFormSchema,
  type ThresholdValues,
} from "../../../form-schemas";

type SetAlertDialogProps = {
  /** The row to edit; null keeps the dialog closed. */
  row: InventoryItem | null;
  onClose: () => void;
  onSubmit: (row: InventoryItem, threshold: string | null) => Promise<void>;
};

/** Sets the quantity at or below which a stock row counts as running low. */
export function SetAlertDialog({
  row,
  onClose,
  onSubmit,
}: SetAlertDialogProps) {
  // Keep the last row so the text doesn't empty while the dialog fades out
  const [shown, setShown] = useState(row);
  if (row && row !== shown) setShown(row);

  const form = useForm<ThresholdValues>({
    resolver: zodResolver(thresholdFormSchema),
    defaultValues: { lowStockThreshold: "" },
  });
  const { reset } = form;
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (row) reset({ lowStockThreshold: row.lowStockThreshold ?? "" });
  }, [row, reset]);

  async function save(threshold: string | null) {
    if (!row) return;
    try {
      await onSubmit(row, threshold);
      onClose();
    } catch (error) {
      toast.error(
        errorMessage(error, "Couldn't save the alert level. Try again."),
      );
    }
  }

  async function clear() {
    setClearing(true);
    await save(null);
    setClearing(false);
  }

  return (
    <FormDialog
      open={row !== null}
      onClose={onClose}
      title="Set alert level"
      description={
        shown &&
        `${shown.name} at ${shown.location.name}. Everyone in the organization sees this alert.`
      }
      submitLabel="Save alert level"
      pending={form.formState.isSubmitting || clearing}
      onSubmit={form.handleSubmit((values) => save(values.lowStockThreshold))}
    >
      <TextField
        control={form.control}
        name="lowStockThreshold"
        label={
          shown ? `Alert at or below (${shown.unit})` : "Alert at or below"
        }
        inputMode="decimal"
        autoComplete="off"
        hint={
          shown &&
          `Now ${formatQuantity(shown.availableQuantity)} ${shown.unit}.`
        }
      />
      {shown?.lowStockThreshold !== null && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="justify-self-start rounded-sm"
          disabled={clearing}
          onClick={clear}
        >
          Clear alert level
        </Button>
      )}
    </FormDialog>
  );
}
