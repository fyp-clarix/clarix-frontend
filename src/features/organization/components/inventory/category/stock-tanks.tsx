"use client";

import type { InventoryItem } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatQuantity, stockStatus } from "../../../lib/inventory-stock";

const FILL = {
  ok: "bg-chart-2",
  unset: "bg-chart-3",
  low: "bg-[#b07a2a]",
  out: "bg-destructive",
} as const;
const num = (value: string) => Number.parseFloat(value) || 0;

/**
 * Stock level: one tank per stock row, filled to its quantity, with a dashed line at its alert level. Each tank is scaled
 * on its own (twice the alert level, or the stock if higher), so units never mix. Click a tank to open the item.
 */
export function StockTanks({
  rows,
  onOpen,
}: {
  rows: InventoryItem[];
  onOpen: (row: InventoryItem) => void;
}) {
  // Without an alert level, a tank is scaled against the fullest row of the same unit.
  const maxByUnit = new Map<string, number>();
  for (const row of rows)
    maxByUnit.set(
      row.unit,
      Math.max(maxByUnit.get(row.unit) ?? 0, num(row.availableQuantity)),
    );

  return (
    <div className="flex gap-4 overflow-x-auto px-1 pt-2 pb-1">
      {rows.map((row) => {
        const quantity = num(row.availableQuantity);
        const alert =
          row.lowStockThreshold === null ? null : num(row.lowStockThreshold);
        const scale =
          alert !== null
            ? Math.max(quantity, alert * 2)
            : maxByUnit.get(row.unit) || 1;
        const fill = Math.min(100, (quantity / (scale || 1)) * 100);
        const status = stockStatus(row);
        return (
          <button
            key={row.id}
            type="button"
            onClick={() => onOpen(row)}
            aria-label={`${row.name} at ${row.location.name}: ${formatQuantity(row.availableQuantity)} ${row.unit}${alert !== null ? `, alert at ${formatQuantity(row.lowStockThreshold!)}` : ""}`}
            className="group grid w-22 shrink-0 justify-items-center gap-2 rounded-sm p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="font-mono text-[12.5px] font-semibold text-foreground tabular-nums">
              {formatQuantity(row.availableQuantity)}{" "}
              <span className="font-normal text-muted-foreground">
                {row.unit}
              </span>
            </span>
            <span className="relative h-44 w-16 overflow-hidden rounded-t-xl rounded-b-md border-2 border-input bg-muted transition-transform group-hover:-translate-y-0.5 motion-reduce:transition-none">
              <span
                className={cn(
                  "absolute inset-x-0 bottom-0 opacity-85 motion-safe:animate-[tank-fill_900ms_ease-out]",
                  FILL[status],
                )}
                style={{ height: `${fill}%` }}
              />
              {alert !== null && (
                <span
                  className={cn(
                    "absolute -inset-x-0.5 border-t-2 border-dashed border-foreground",
                    (status === "low" || status === "out") &&
                      "motion-safe:animate-[pulse_1.2s_ease-in-out_2]",
                  )}
                  style={{ bottom: `${Math.min(100, (alert / scale) * 100)}%` }}
                />
              )}
            </span>
            <span className="line-clamp-2 h-8 text-center text-xs leading-tight text-foreground">
              {row.name}
            </span>
            <span className="-mt-1.5 line-clamp-1 text-center text-[11px] text-muted-foreground">
              {row.location.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
