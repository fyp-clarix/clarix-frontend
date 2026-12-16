"use client";

import { SelectField } from "@/components/forms/form-controls";
import { FormDialog } from "@/components/forms/form-dialog";
import { TextField } from "@/features/auth/components/form-parts";
import {
  ApiError,
  errorMessage,
  type AddSiteBody,
  type Category,
  type Location,
} from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useCopilotForm } from "@/hooks/use-copilot-form";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import {
  stockSchema,
  type StockOutput,
  type StockValues,
} from "../../../form-schemas";
import { PictureField } from "@/components/forms/picture-field";
import { SitePicker } from "./site-picker";

const EMPTY: StockValues = {
  name: "",
  categoryId: "",
  unit: "",
  locationId: "",
  availableQuantity: "",
  lowStockThreshold: "",
};

// Which page holds each field, so a refusal from the server shows the page with that field.
const PAGE_OF: Record<keyof StockValues, number> = {
  name: 0,
  categoryId: 0,
  unit: 0,
  locationId: 1,
  availableQuantity: 2,
  lowStockThreshold: 2,
};

// These 400s carry no "field:" prefix, so they're matched by their text.
function fieldForMessage(message: string): keyof StockValues | null {
  if (
    message === "Unknown category" ||
    message === "Funds are not inventory stock"
  )
    return "categoryId";
  if (message.startsWith("Unit must be one of")) return "unit";
  if (message === "Unknown location") return "locationId";
  return null;
}

type AddStockDialogProps = {
  open: boolean;
  categories: Category[];
  /** The organization's own sites: the only places it may choose. */
  locations: Location[];
  /** Adds a site, offered when there are none or the user wants another. */
  onAddSite: (body: AddSiteBody) => Promise<Location>;
  /** Opens with this category chosen, when adding from a category's own page. */
  presetCategoryId?: string;
  onClose: () => void;
  /** The picture is optional; it is uploaded once the row exists. */
  onSubmit: (values: StockOutput, picture: File | null) => Promise<void>;
};

/** Adds an inventory row, with an optional picture. Name, category, unit and location can't change afterwards. */
export function AddStockDialog({
  open,
  categories,
  locations,
  onAddSite,
  presetCategoryId,
  onClose,
  onSubmit,
}: AddStockDialogProps) {
  const form = useForm<StockValues, unknown, StockOutput>({
    resolver: zodResolver(stockSchema),
    defaultValues: EMPTY,
  });
  const { reset, control, setValue } = form;
  const categoryId = useWatch({ control, name: "categoryId" });
  const [picture, setPicture] = useState<File | null>(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (open) reset({ ...EMPTY, categoryId: presetCategoryId ?? "" });
  }, [open, presetCategoryId, reset]);
  // Each opening starts without a picture (adjusted during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPicture(null);
      setPage(0);
    }
  }

  const stockable = categories.filter((c) => c.supportedType !== "FUNDS");
  const units = stockable.find((c) => c.id === categoryId)?.allowedUnits ?? [];

  // Sirius can offer to pick the category and unit from the name typed. It reads the name only when the user accepts.
  const typedName = useWatch({ control, name: "name" });
  const chosenUnit = useWatch({ control, name: "unit" });
  useCopilotForm({
    name: "stock",
    dialog: "add-stock",
    enabled: open,
    fields: ["name", "categoryId", "unit"],
    filled: [
      typedName.trim().length >= 3 && "name",
      categoryId && "categoryId",
      chosenUnit && "unit",
    ].filter((field): field is string => !!field),
    handle: {
      values: () => ({ name: form.getValues("name") }),
      apply: (values) => {
        const category = stockable.find(
          (c) => c.id === values.categoryId || c.code === values.categoryCode,
        );
        if (!category) return;
        setValue("categoryId", category.id, { shouldDirty: true });
        setValue(
          "unit",
          typeof values.unit === "string" &&
            category.allowedUnits.includes(values.unit)
            ? values.unit
            : "",
          { shouldDirty: true },
        );
      },
    },
  });

  async function submit(values: StockOutput) {
    try {
      await onSubmit(values, picture);
      onClose();
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 400 || error.status === 409)
      ) {
        const message = error.messages[0] ?? "Couldn't add the stock.";
        const field = error.status === 400 ? fieldForMessage(message) : null;
        form.setError(field ?? "root", { message });
        if (field) setPage(PAGE_OF[field]);
      } else {
        toast.error(errorMessage(error, "Couldn't add the stock. Try again."));
      }
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      page={page}
      onPageChange={setPage}
      submitLabel="Add stock"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={form.handleSubmit(submit)}
      pages={[
        {
          title: "What is it?",
          description: "Name, category and unit are fixed once added.",
          validate: () => form.trigger(["name", "categoryId", "unit"]),
          content: (
            <>
              <TextField
                control={control}
                name="name"
                label="Item name"
                autoComplete="off"
                hint="For example, Rice or Paracetamol 500 mg."
              />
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
                placeholder={
                  categoryId ? "Choose a unit" : "Choose a category first"
                }
                disabled={!categoryId}
              />
            </>
          ),
        },
        {
          title: "Where is it kept?",
          description: locations.length
            ? "Pick the site on the map or from the list. It can't change once added."
            : "Your organization has no sites yet. Add the place where you keep this stock.",
          className: "sm:max-w-xl",
          validate: () => form.trigger("locationId"),
          content: (
            <Controller
              control={control}
              name="locationId"
              render={({ field, fieldState }) => (
                <SitePicker
                  sites={locations}
                  value={field.value}
                  onChange={(id) => {
                    field.onChange(id);
                    void form.trigger("locationId");
                  }}
                  error={fieldState.error?.message}
                  onAddSite={onAddSite}
                />
              )}
            />
          ),
        },
        {
          title: "How much?",
          description:
            "The amount on hand now, when to warn you, and a picture if you have one.",
          content: (
            <>
              <TextField
                control={control}
                name="availableQuantity"
                label="Quantity"
                inputMode="decimal"
                autoComplete="off"
                hint="Up to 3 decimal places."
              />
              <TextField
                control={control}
                name="lowStockThreshold"
                label="Alert at or below (optional)"
                inputMode="decimal"
                autoComplete="off"
              />
              <PictureField
                file={picture}
                onChange={setPicture}
                disabled={form.formState.isSubmitting}
              />
            </>
          ),
        },
      ]}
    />
  );
}
