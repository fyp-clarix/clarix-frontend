"use client";

import { CategoryChip } from "@/components/display/category-chip";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { FormDialog } from "@/components/forms/form-dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  ApiError,
  applyFieldErrors,
  errorMessage,
  type ProposeAssignmentBody,
  type PublicRequestItem,
} from "@/lib/api";
import { formatQuantity } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { InfoIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { allocateSchema, type AllocateValues } from "../../form-schemas";
import {
  exceeds,
  matchingStock,
  maxQuantity,
  type OwnedStock,
} from "../../lib/allocation";
import { isHeadCount, quantityLabel, unitLabel } from "../../lib/units";

const labelClass =
  "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";
const EMPTY: AllocateValues = { stockContributionId: "", quantity: "" };

export type AllocationTarget = {
  item: PublicRequestItem;
  requestTitle: string;
  place: string;
};

type AllocateDialogProps = {
  target: AllocationTarget | null;
  /** All of the event's declared stock; the dialog keeps what matches the item. */
  stock: OwnedStock[];
  /** The lead organization, so its own stock reads "your organization". */
  orgId: string;
  onClose: () => void;
  onSubmit: (body: ProposeAssignmentBody) => Promise<void>;
};

/**
 * Allocate stock (goods) or Allocate service (service): pick an organization's declared event stock and a quantity
 * up to the smaller of what the item still needs and what the stock has left. The owner accepts before it becomes a mission.
 */
export function AllocateDialog({
  target,
  stock,
  orgId,
  onClose,
  onSubmit,
}: AllocateDialogProps) {
  const form = useForm<AllocateValues>({
    resolver: zodResolver(allocateSchema),
    defaultValues: EMPTY,
  });
  const { control, reset, setValue, setError } = form;
  const chosenId = useWatch({ control, name: "stockContributionId" });

  // Keep the last target so the dialog doesn't empty while it fades out.
  const [shown, setShown] = useState(target);
  if (target && target !== shown) setShown(target);
  const fits = shown ? matchingStock(shown.item, stock) : [];
  // A string, so the reset runs once per opening, not on every render of the page behind.
  const onlyChoice = fits.length === 1 ? fits[0].contribution.id : "";

  useEffect(() => {
    if (target) reset({ ...EMPTY, stockContributionId: onlyChoice });
  }, [target, onlyChoice, reset]);

  if (!shown) return null;

  const { item } = shown;
  const service = item.type === "SERVICE";
  const action = service ? "Allocate service" : "Allocate stock";
  const chosen = fits.find((s) => s.contribution.id === chosenId);
  const available = item.progress.availableQuantity;
  const max = chosen
    ? maxQuantity(available, chosen.contribution.remainingQuantity)
    : null;
  const units = (q: string) => unitLabel(item.unit, q);

  async function submit(values: AllocateValues) {
    if (max && exceeds(values.quantity, max)) {
      setError("quantity", {
        message: `At most ${formatQuantity(max)} ${units(max)}.`,
      });
      return;
    }
    try {
      await onSubmit({
        stockContributionId: values.stockContributionId,
        itemId: item.id,
        quantity: values.quantity.trim(),
      });
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409)
        setError("root", {
          message: errorMessage(error, "Couldn't allocate."),
        });
      else {
        const rest = applyFieldErrors(error, setError, [
          "quantity",
          "stockContributionId",
        ]);
        if (rest.length)
          toast.error(errorMessage(error, "Couldn't allocate. Try again."));
      }
    }
  }

  const owner = chosen?.owner;
  return (
    <FormDialog
      open={target !== null}
      onClose={onClose}
      title={action}
      description={`Pick contributed ${service ? "help" : "stock"} that matches this item. Its owner accepts before it becomes a mission.`}
      submitLabel={action}
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={form.handleSubmit(submit)}
    >
      <div className="flex items-center gap-3 rounded-sm bg-muted px-3 py-2.5">
        <CategoryChip code={item.category.code} size="sm" />
        <div className="min-w-0 text-sm">
          <p className="font-medium text-foreground">{item.description}</p>
          <p className="text-xs text-muted-foreground">
            {shown.requestTitle} · {shown.place} ·{" "}
            <span className="font-mono text-foreground tabular-nums">
              {formatQuantity(available)}
            </span>{" "}
            {units(available)} still needed
          </p>
        </div>
      </div>

      <Controller
        control={control}
        name="stockContributionId"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <span className={labelClass} id="stock-label">
              {service ? "Whose help" : "Whose stock"}
            </span>
            <div
              role="radiogroup"
              aria-labelledby="stock-label"
              className="grid gap-1.5"
            >
              {fits.map(({ contribution, owner }) => {
                const on = field.value === contribution.id;
                return (
                  <button
                    key={contribution.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      field.onChange(contribution.id);
                      setValue("quantity", "");
                    }}
                    className={cn(
                      "grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 rounded-sm border bg-background px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      on
                        ? "border-primary ring-1 ring-primary"
                        : "border-border hover:border-foreground/40",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-4 place-items-center rounded-full border-[1.5px]",
                        on ? "border-primary" : "border-muted-foreground",
                      )}
                      aria-hidden="true"
                    >
                      {on && (
                        <span className="size-2 rounded-full bg-primary" />
                      )}
                    </span>
                    <EntityAvatar
                      url={owner.logoUrl}
                      id={owner.id}
                      name={owner.name}
                      size={28}
                      kind="organization"
                    />
                    <span className="min-w-0">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium text-foreground">
                          {owner.name}
                        </span>
                        {owner.id === orgId && (
                          <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 font-mono text-[10px] tracking-[0.08em] text-primary-foreground uppercase">
                            Your organization
                          </span>
                        )}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {contribution.inventory.name}
                      </span>
                    </span>
                    <span className="font-mono text-sm whitespace-nowrap tabular-nums">
                      {formatQuantity(contribution.remainingQuantity)}{" "}
                      <span className="text-xs text-muted-foreground">
                        {units(contribution.remainingQuantity)} left
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Controller
        control={control}
        name="quantity"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="allocate-quantity" className={labelClass}>
              {quantityLabel(item.unit)}
            </FieldLabel>
            <div
              className="flex items-stretch overflow-hidden rounded-sm border border-input focus-within:ring-2 focus-within:ring-ring/50 aria-invalid:border-destructive"
              aria-invalid={fieldState.invalid}
            >
              <Input
                {...field}
                id="allocate-quantity"
                inputMode="decimal"
                autoComplete="off"
                disabled={!chosen}
                placeholder={
                  max
                    ? `Up to ${formatQuantity(max)}`
                    : `Pick ${service ? "whose help" : "stock"} first`
                }
                aria-invalid={fieldState.invalid}
                className="h-10 rounded-none border-0 font-mono tabular-nums shadow-none focus-visible:ring-0"
              />
              <span className="grid place-items-center border-l border-border px-3 font-mono text-xs text-muted-foreground">
                {isHeadCount(item.unit) ? "people" : item.unit}
              </span>
              {max && (
                <button
                  type="button"
                  onClick={() =>
                    setValue("quantity", max, { shouldValidate: true })
                  }
                  className="border-l border-border bg-secondary px-3 font-mono text-xs hover:text-foreground"
                >
                  Max {formatQuantity(max)}
                </button>
              )}
            </div>
            {!fieldState.invalid && (
              <FieldDescription>
                {chosen && max
                  ? `Up to ${formatQuantity(max)}: the smaller of what the item still needs (${formatQuantity(available)}) and what this ${service ? "help" : "stock"} has left (${formatQuantity(chosen.contribution.remainingQuantity)}).`
                  : "The limit appears once you pick."}
              </FieldDescription>
            )}
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <p className="flex gap-2 border-l-2 border-primary bg-primary/5 px-3 py-2.5 text-xs text-muted-foreground">
        <InfoIcon
          className="mt-0.5 size-3.5 shrink-0 text-primary"
          aria-hidden="true"
        />
        {owner && owner.id === orgId
          ? "Your organization's own stock: this commits it now and creates the mission."
          : `${owner?.name ?? "The owner"} must accept. Until then you can withdraw it in Allocation.`}
      </p>
    </FormDialog>
  );
}
