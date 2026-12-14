"use client";

import type { InventoryItem } from "@/lib/api";
import {
  formatQuantity,
  stockLevel,
  stockStatus,
} from "../../../lib/inventory-stock";
import { ItemImage } from "../item-image";
import { categoryColor, StatusBadge, StockMeter } from "../stock-parts";

/** One stock row, compact: picture, name, site, quantity and status. Opens the item window. */
export function ItemCard({
  row,
  rows,
  onOpen,
}: {
  row: InventoryItem;
  rows: InventoryItem[];
  onOpen: (row: InventoryItem) => void;
}) {
  const status = stockStatus(row);
  return (
    <button
      type="button"
      onClick={() => onOpen(row)}
      aria-haspopup="dialog"
      style={categoryColor(row.category.code)}
      className="relative grid min-w-0 content-start gap-2.5 overflow-hidden rounded-sm border border-border bg-card p-3 pb-4 text-left transition-[border-color,transform] hover:-translate-y-0.5 hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <ItemImage
          url={row.imageUrl}
          categoryCode={row.category.code}
          name={row.name}
          size="md"
        />
        <span className="grid min-w-0">
          <span className="truncate text-sm leading-tight font-semibold text-foreground">
            {row.name}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {row.location.name}
          </span>
        </span>
      </span>
      <span className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1.5">
        <span className="font-mono text-xl leading-none font-medium text-foreground tabular-nums">
          {formatQuantity(row.availableQuantity)}
          <small className="ml-1 text-xs font-normal text-muted-foreground">
            {row.unit}
          </small>
        </span>
        <StatusBadge status={status} />
      </span>
      <StockMeter
        value={stockLevel(row, rows)}
        bad={status === "low" || status === "out"}
        tick={row.lowStockThreshold !== null}
      />
    </button>
  );
}
