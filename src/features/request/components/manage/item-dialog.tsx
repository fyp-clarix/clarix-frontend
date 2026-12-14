"use client";

import { TOKEN_SYMBOL, displayUnit } from "@/lib/token-amount";
import { SelectField } from "@/components/forms/form-controls";
import { FormDialog } from "@/components/forms/form-dialog";
import { TextField } from "@/features/auth/components/form-parts";
import {
  ApiError,
  errorMessage,
  type AddItemBody,
  type Requester,
  type RequestItem,
  type UpdateItemBody,
} from "@/lib/api";
import { formatQuantity, toMilli } from "@/lib/quantity";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { requestItemSchema, type RequestItemValues } from "../../form-schemas";
import { useCategories } from "../../queries";

const EMPTY: RequestItemValues = {
  categoryId: "",
  unit: "",
  targetQuantity: "",
  description: "",
};

type ItemDialogProps = {
  open: boolean;
  /** The item to edit; null adds a new one. */
  item: RequestItem | null;
  requester: Requester;
  onClose: () => void;
  onAdd: (body: AddItemBody) => Promise<void>;
  onUpdate: (item: RequestItem, body: UpdateItemBody) => Promise<void>;
};

/**
 * Adds or edits one item. Once an item has a contribution its category and unit are fixed and its
 * target may only go up; the dialog locks those fields to match, and the backend enforces it.
 */
export function ItemDialog({
  open,
  item,
  requester,
  onClose,
  onAdd,
  onUpdate,
}: ItemDialogProps) {
  // Keep the last item so the fields don't empty while the dialog fades out
  const [shown, setShown] = useState(item);
  if (item && item !== shown) setShown(item);
  const editing = open ? item : shown;

  const categories = useCategories();
  const form = useForm<RequestItemValues>({
    resolver: zodResolver(requestItemSchema),
    defaultValues: EMPTY,
  });
  const { reset, control, setValue } = form;
  const categoryId = useWatch({ control, name: "categoryId" });

  useEffect(() => {
    if (!open) return;
    reset(
      item
        ? {
            categoryId: item.category.id,
            unit: item.unit,
            targetQuantity: item.targetQuantity,
            description: item.description,
          }
        : EMPTY,
    );
  }, [open, item, reset]);

  const locked = Boolean(editing?.hasContribution);
  // Members and organizations alike may ask for funds: they are paid to the requester's own wallet (S6).
  const allowed = categories.data ?? [];
  const category = categories.data?.find((c) => c.id === categoryId);

  async function submit(values: RequestItemValues) {
    if (
      locked &&
      editing &&
      toMilli(values.targetQuantity) < toMilli(editing.targetQuantity)
    ) {
      form.setError("targetQuantity", {
        message: `After a contribution the target can only go up from ${formatQuantity(editing.targetQuantity)}`,
      });
      return;
    }
    try {
      if (editing) {
        // Only what changed, so a locked item never sends its fixed terms back.
        const body: UpdateItemBody = {};
        if (values.categoryId !== editing.category.id)
          body.categoryId = values.categoryId;
        if (values.unit !== editing.unit) body.unit = values.unit;
        if (toMilli(values.targetQuantity) !== toMilli(editing.targetQuantity))
          body.targetQuantity = values.targetQuantity;
        if (values.description.trim() !== editing.description)
          body.description = values.description;
        if (Object.keys(body).length > 0) await onUpdate(editing, body);
      } else {
        await onAdd(values);
      }
      onClose();
    } catch (error) {
      if (error instanceof ApiError && [400, 403, 409].includes(error.status)) {
        form.setError("root", {
          message: error.messages[0] ?? "This item can't be saved.",
        });
      } else {
        toast.error(errorMessage(error, "Couldn't save the item. Try again."));
      }
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={editing ? "Edit item" : "Add item"}
      description={
        locked
          ? "This item already has a contribution, so its category and unit are fixed and its target can only go up."
          : editing
            ? "Nothing has been contributed yet, so every field can change."
            : "Another item for this request."
      }
      submitLabel={editing ? "Save item" : "Add item"}
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={form.handleSubmit(submit)}
    >
      <SelectField
        control={control}
        name="categoryId"
        label="Category"
        placeholder={categories.isLoading ? "Loading…" : "Choose a category"}
        options={allowed.map((c) => ({ value: c.id, label: c.name }))}
        disabled={locked}
        onChosen={() => setValue("unit", "")}
      />
      <SelectField
        control={control}
        name="unit"
        label="Unit"
        placeholder={category ? "Choose a unit" : "Choose a category first"}
        options={(category?.allowedUnits ?? []).map((u) => ({
          value: u,
          label: u,
        }))}
        disabled={locked || !category}
      />
      <TextField
        control={control}
        name="targetQuantity"
        label="Target"
        inputMode="decimal"
        autoComplete="off"
        hint={
          locked && editing
            ? `At least ${formatQuantity(editing.targetQuantity)} ${displayUnit(editing.unit)}.`
            : category?.supportedType === "FUNDS"
              ? `In ${TOKEN_SYMBOL}, paid to ${requester.type === "ORGANIZATION" ? "your organization's" : "your"} wallet.`
              : "Up to 3 decimal places."
        }
      />
      <TextField
        control={control}
        name="description"
        label="What exactly"
        autoComplete="off"
      />
    </FormDialog>
  );
}
