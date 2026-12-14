"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ItemImage } from "@/features/organization/components/inventory/item-image";
import { NewStockDialog } from "@/features/organization/components/inventory/dialogs/new-stock-dialog";
import { PlusIcon } from "lucide-react";
import { formatQuantity, QUANTITY_PATTERN, toMilli } from "@/lib/quantity";
import { useState } from "react";
import { useOrganizationStock } from "../../queries";

const ZERO = BigInt(0);

// "" declares nothing from that row; anything else must be a positive quantity within what's free.
function problemWith(value: string, available: string): string | null {
  if (value === "") return null;
  if (!QUANTITY_PATTERN.test(value)) return "Up to 3 decimal places";
  if (toMilli(value) === ZERO) return "More than 0, or leave it empty";
  if (toMilli(value) > toMilli(available))
    return `Only ${formatQuantity(available)} available`;
  return null;
}

/**
 * The organization's stock with a quantity box per row, for declaring stock to an event: on accepting an invitation,
 * or later while taking part. `contributions` is what to send; `check()` marks every row and says whether all are valid.
 */
export function useStockDeclaration(orgId: string) {
  const stock = useOrganizationStock(orgId);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);

  const rows = stock.data ?? [];
  const trimmed = Object.fromEntries(
    rows.map((row) => [row.id, (quantities[row.id] ?? "").trim()]),
  );
  const problems = Object.fromEntries(
    rows.map((row) => [
      row.id,
      problemWith(trimmed[row.id], row.availableQuantity),
    ]),
  );
  const declared = rows.filter((row) => trimmed[row.id] !== "");

  return {
    orgId,
    stock,
    rows,
    quantities,
    setQuantities,
    touched,
    trimmed,
    problems,
    count: declared.length,
    contributions: declared.map((row) => ({
      inventoryId: row.id,
      quantity: trimmed[row.id],
    })),
    check: () => {
      setTouched(true);
      return !rows.some((row) => problems[row.id]);
    },
    reset: () => {
      setQuantities({});
      setTouched(false);
    },
  };
}

export type StockDeclaration = ReturnType<typeof useStockDeclaration>;

/** The rows of `useStockDeclaration`: loading, failure, nothing to declare, or one quantity box per stock row. */
export function StockDeclarationList({
  declaration,
}: {
  declaration: StockDeclaration;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="grid gap-2">
      <StockRows declaration={declaration} />
      {/* A kind of stock not in the inventory yet: recorded there first, then declared like the rest. */}
      {!declaration.stock.isLoading && !declaration.stock.isError && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full rounded-sm border-dashed"
          onClick={() => setAdding(true)}
        >
          <PlusIcon aria-hidden="true" />
          New stock type
        </Button>
      )}
      <NewStockDialog
        orgId={declaration.orgId}
        open={adding}
        onClose={() => setAdding(false)}
        // The new row arrives with its whole amount filled in, ready to declare.
        onAdded={(row) =>
          declaration.setQuantities((current) => ({
            ...current,
            [row.id]: row.availableQuantity,
          }))
        }
      />
    </div>
  );
}

function StockRows({ declaration }: { declaration: StockDeclaration }) {
  const { stock, rows, quantities, setQuantities, touched, trimmed, problems } =
    declaration;

  if (stock.isLoading) {
    return (
      <div className="grid gap-2" aria-busy="true">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }
  if (stock.isError) {
    return (
      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
        Couldn&apos;t load your stock.
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-sm"
          onClick={() => void stock.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <p className="rounded-sm border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
        Nothing in your inventory yet. Add a new stock type below.
      </p>
    );
  }

  return (
    <ul className="grid gap-2">
      {rows.map((row) => {
        const problem = touched || trimmed[row.id] ? problems[row.id] : null;
        const inputId = `declare-${row.id}`;
        return (
          <li
            key={row.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-sm border border-border px-3 py-2.5"
          >
            <label
              htmlFor={inputId}
              className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-2.5"
            >
              <ItemImage
                url={row.imageUrl}
                categoryCode={row.category.code}
                name={row.name}
                size="md"
              />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-foreground">
                  {row.name}
                </span>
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
                  onChange={(e) =>
                    setQuantities((current) => ({
                      ...current,
                      [row.id]: e.target.value,
                    }))
                  }
                  aria-invalid={Boolean(problem)}
                  aria-describedby={problem ? `${inputId}-error` : undefined}
                  className="h-10 w-24 shrink-0 rounded-sm text-right font-mono tabular-nums"
                />
                <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                  {row.unit}
                </span>
              </div>
              {problem && (
                <p
                  id={`${inputId}-error`}
                  className="mt-1 text-xs text-destructive"
                >
                  {problem}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
