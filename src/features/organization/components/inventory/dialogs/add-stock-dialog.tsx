"use client";

import { SelectField } from "@/components/forms/form-controls";
import { FormDialog } from "@/components/forms/form-dialog";
import { TextField } from "@/features/auth/components/form-parts";
import { ApiError, errorMessage, type Category, type Location } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { stockSchema, type StockOutput, type StockValues } from "../../../form-schemas";

const EMPTY: StockValues = { name: "", categoryId: "", unit: "", locationId: "", availableQuantity: "", lowStockThreshold: "" };

// These 400s carry no "field:" prefix, so they're matched by their text.
function fieldForMessage(message: string): keyof StockValues | null {
  if (message === "Unknown category" || message === "Funds are not inventory stock") return "categoryId";
  if (message.startsWith("Unit must be one of")) return "unit";
  if (message === "Unknown location") return "locationId";
  return null;
}

type AddStockDialogProps = {
  open: boolean;
  categories: Category[];
  locations: Location[];
  /** Opens with this category chosen, when adding from a category's own page. */
  presetCategoryId?: string;
  onClose: () => void;
  onSubmit: (values: StockOutput) => Promise<void>;
};

/** Adds an inventory row. Name, category, unit and location can't change afterwards. */
export function AddStockDialog({ open, categories, locations, presetCategoryId, onClose, onSubmit }: AddStockDialogProps) {
  const form = useForm<StockValues, unknown, StockOutput>({ resolver: zodResolver(stockSchema), defaultValues: EMPTY });
  const { reset, control, setValue } = form;
  const categoryId = useWatch({ control, name: "categoryId" });

  useEffect(() => {
    if (open) reset({ ...EMPTY, categoryId: presetCategoryId ?? "" });
  }, [open, presetCategoryId, reset]);

  const stockable = categories.filter((c) => c.supportedType !== "FUNDS");
  const units = stockable.find((c) => c.id === categoryId)?.allowedUnits ?? [];

  async function submit(values: StockOutput) {
    try {
      await onSubmit(values);
      onClose();
    } catch (error) {
      if (error instanceof ApiError && (error.status === 400 || error.status === 409)) {
        const message = error.messages[0] ?? "Couldn't add the stock.";
        const field = error.status === 400 ? fieldForMessage(message) : null;
        form.setError(field ?? "root", { message });
      } else {
        toast.error(errorMessage(error, "Couldn't add the stock. Try again."));
      }
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Add stock"
      description="Name, category, unit and location are fixed once added."
      submitLabel="Add stock"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={form.handleSubmit(submit)}
    >
      <TextField control={control} name="name" label="Item name" autoComplete="off" hint="For example, Rice or Paracetamol 500 mg." />
      <SelectField
        control={control}
        name="categoryId"
        label="Category"
        options={stockable.map((c) => ({ value: c.id, label: c.name }))}
        placeholder="Choose a category"
        onChosen={() => setValue("unit", "")}
      />
      <SelectField
        control={control}
        name="unit"
        label="Unit"
        options={units.map((u) => ({ value: u, label: u }))}
        placeholder={categoryId ? "Choose a unit" : "Choose a category first"}
        disabled={!categoryId}
      />
      <SelectField control={control} name="locationId" label="Location" options={locations.map((l) => ({ value: l.id, label: l.name }))} placeholder="Choose a location" />
      <TextField control={control} name="availableQuantity" label="Quantity" inputMode="decimal" autoComplete="off" hint="Up to 3 decimal places." />
      <TextField control={control} name="lowStockThreshold" label="Alert at or below (optional)" inputMode="decimal" autoComplete="off" />
    </FormDialog>
  );
}
