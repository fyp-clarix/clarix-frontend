"use client";

import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ItemImage } from "@/features/organization/components/inventory/item-image";
import { ApiError, errorMessage, type AcceptInvitationBody, type OrganizationParticipation } from "@/lib/api";
import { formatQuantity, QUANTITY_PATTERN, toMilli } from "@/lib/quantity";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useOrganizationStock } from "../../queries";

type AcceptInvitationDialogProps = {
  orgId: string;
  /** The invitation to accept; null keeps the dialog closed. */
  invitation: OrganizationParticipation | null;
  onClose: () => void;
  onSubmit: (invitation: OrganizationParticipation, body: AcceptInvitationBody) => Promise<void>;
};

const ZERO = BigInt(0);

// "" declares nothing from that row; anything else must be a positive quantity within what's free.
function problemWith(value: string, available: string): string | null {
  if (value === "") return null;
  if (!QUANTITY_PATTERN.test(value)) return "Up to 3 decimal places";
  if (toMilli(value) === ZERO) return "More than 0, or leave it empty";
  if (toMilli(value) > toMilli(available)) return `Only ${formatQuantity(available)} available`;
  return null;
}

/**
 * Accepts an invitation, declaring stock from the organization's own inventory. Declaring is optional,
 * but in this version stock can only be declared here, at acceptance. Declared stock leaves the inventory.
 */
export function AcceptInvitationDialog({ orgId, invitation, onClose, onSubmit }: AcceptInvitationDialogProps) {
  // Keep the last invitation so the text doesn't empty while the dialog fades out
  const [shown, setShown] = useState(invitation);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);
  const [rootError, setRootError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (invitation && invitation !== shown) {
    setShown(invitation);
    setQuantities({});
    setTouched(false);
    setRootError(null);
  }

  const stock = useOrganizationStock(orgId);
  const rows = stock.data ?? [];
  const trimmed = Object.fromEntries(rows.map((row) => [row.id, (quantities[row.id] ?? "").trim()]));
  const problems = Object.fromEntries(rows.map((row) => [row.id, problemWith(trimmed[row.id], row.availableQuantity)]));
  const declared = rows.filter((row) => trimmed[row.id] !== "");
  const isLead = shown?.role === "LEAD";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invitation) return;
    setTouched(true);
    if (rows.some((row) => problems[row.id])) return;

    setPending(true);
    setRootError(null);
    try {
      await onSubmit(invitation, { contributions: declared.map((row) => ({ inventoryId: row.id, quantity: trimmed[row.id] })) });
      onClose();
    } catch (error) {
      // 409: not enough stock (someone used it meanwhile), already answered, or the event moved on. 400: a row that isn't ours.
      if (error instanceof ApiError && (error.status === 409 || error.status === 400)) {
        setRootError(error.messages[0] ?? "This invitation can't be accepted.");
      } else {
        toast.error(errorMessage(error, "Couldn't accept the invitation. Try again."));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <FormDialog
      open={invitation !== null}
      onClose={onClose}
      title={isLead ? "Accept leadership" : "Accept invitation"}
      description={
        shown &&
        (isLead
          ? `Your organization leads ${shown.event.title}, and it becomes active. Its lead coordinators can then invite other organizations.`
          : `Your organization joins ${shown.event.title}.`)
      }
      submitLabel={declared.length ? `Accept and declare ${declared.length}` : "Accept"}
      pending={pending}
      rootError={rootError ?? undefined}
      rootAction={
        rootError && (
          <Button type="button" variant="outline" size="sm" className="shrink-0 rounded-sm" onClick={() => void stock.refetch()}>
            Reload stock
          </Button>
        )
      }
      onSubmit={submit}
    >
      <fieldset className="grid gap-2.5">
        <legend className="mb-1 font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Declare stock (optional)</legend>
        <p className="text-sm text-muted-foreground">
          Declared stock moves out of your inventory into this event, still labelled as yours. Stock can only be declared now, when you accept.
        </p>

        {stock.isLoading ? (
          <div className="grid gap-2" aria-busy="true">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : stock.isError ? (
          <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
            Couldn&apos;t load your stock.
            <Button type="button" variant="outline" size="sm" className="rounded-sm" onClick={() => void stock.refetch()}>
              Retry
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <p className="rounded-sm border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">Your organization has no stock to declare.</p>
        ) : (
          <ul className="grid max-h-72 gap-2 overflow-y-auto pr-1">
            {rows.map((row) => {
              const problem = touched || trimmed[row.id] ? problems[row.id] : null;
              const inputId = `declare-${row.id}`;
              return (
                <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-sm border border-border px-3 py-2.5">
                  <label htmlFor={inputId} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-2.5">
                    <ItemImage url={row.imageUrl} categoryCode={row.category.code} name={row.name} size="md" />
                    <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">{row.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {row.category.name} · {row.location.name}
                    </span>
                    <span className="block font-mono text-xs text-muted-foreground tabular-nums">
                      {formatQuantity(row.availableQuantity)} {row.unit} available
                    </span>
                    </span>
                  </label>
                  <div className="w-36">
                    {/* The unit sits beside the box, not inside it: units like "bottle" are too wide to overlay the number. */}
                    <div className="flex items-center gap-2">
                      <Input
                        id={inputId}
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0"
                        value={quantities[row.id] ?? ""}
                        onChange={(e) => setQuantities((current) => ({ ...current, [row.id]: e.target.value }))}
                        aria-invalid={Boolean(problem)}
                        aria-describedby={problem ? `${inputId}-error` : undefined}
                        className="h-10 w-24 shrink-0 rounded-sm text-right font-mono tabular-nums"
                      />
                      <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">{row.unit}</span>
                    </div>
                    {problem && (
                      <p id={`${inputId}-error`} className="mt-1 text-xs text-destructive">
                        {problem}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>
    </FormDialog>
  );
}
