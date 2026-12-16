"use client";

import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { useCopilotForm } from "@/hooks/use-copilot-form";
import { ApiError, errorMessage, type ContributeStockBody } from "@/lib/api";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { StockDeclarationList, useStockDeclaration } from "./stock-declaration";

type DeclareStockDialogProps = {
  orgId: string;
  open: boolean;
  eventTitle: string;
  onClose: () => void;
  onSubmit: (body: ContributeStockBody) => Promise<void>;
};

/** More stock for an event the organization already takes part in (2026-12-14), from its own inventory. */
export function DeclareStockDialog({
  orgId,
  open,
  eventTitle,
  onClose,
  onSubmit,
}: DeclareStockDialogProps) {
  const declaration = useStockDeclaration(orgId);
  const [rootError, setRootError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Each opening starts empty (adjusted during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      declaration.reset();
      setRootError(null);
    }
  }

  // Sirius can offer to fill in the rows that match what the event still needs. It gets no values from here.
  useCopilotForm({
    name: "declare-stock",
    dialog: "declare-stock",
    enabled: open,
    fields: ["quantities"],
    filled: declaration.count > 0 ? ["quantities"] : [],
    handle: {
      values: () => ({}),
      apply: (values) => {
        const known = new Set(declaration.rows.map((row) => row.id));
        const lines = Array.isArray(values.lines) ? values.lines : [];
        const suggested: Record<string, string> = {};
        for (const line of lines as Record<string, unknown>[]) {
          const id = line?.inventoryItemId ?? line?.inventoryId;
          const quantity = line?.quantity;
          if (
            typeof id === "string" &&
            known.has(id) &&
            (typeof quantity === "string" || typeof quantity === "number")
          )
            suggested[id] = String(quantity);
        }
        declaration.setQuantities((current) => ({ ...current, ...suggested }));
      },
    },
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!declaration.check()) return;
    if (declaration.count === 0) {
      setRootError("Enter a quantity for at least one row.");
      return;
    }
    setPending(true);
    setRootError(null);
    try {
      await onSubmit({ contributions: declaration.contributions });
      onClose();
    } catch (error) {
      // 409: not enough stock now, no longer taking part, or the event closed. 400: a row that isn't ours.
      if (
        error instanceof ApiError &&
        (error.status === 409 || error.status === 400)
      ) {
        setRootError(error.messages[0] ?? "This stock can't be declared.");
      } else {
        toast.error(
          errorMessage(error, "Couldn't declare the stock. Try again."),
        );
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Declare more stock"
      description={`Moves out of your inventory into ${eventTitle}, still labelled as yours. The lead is told.`}
      submitLabel={
        declaration.count ? `Declare ${declaration.count}` : "Declare"
      }
      pending={pending}
      rootError={rootError ?? undefined}
      rootAction={
        rootError && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 rounded-sm"
            onClick={() => void declaration.stock.refetch()}
          >
            Reload stock
          </Button>
        )
      }
      onSubmit={submit}
    >
      <StockDeclarationList declaration={declaration} />
    </FormDialog>
  );
}
