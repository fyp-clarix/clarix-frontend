"use client";

import { Button } from "@/components/ui/button";
import { BellIcon, ImageIcon } from "lucide-react";
import { formatQuantity, stockLevel, stockStatus } from "../../../lib/inventory-stock";
import { dateFormat } from "@/lib/format";
import type { InventoryItem } from "@/lib/api";
import { ItemImage } from "../item-image";
import { categoryColor, StatusBadge, StockMeter } from "../stock-parts";

type ItemCardProps = {
  row: InventoryItem;
  rows: InventoryItem[];
  canEdit: boolean;
  onEdit: (row: InventoryItem) => void;
  onSetAlert: (row: InventoryItem) => void;
  onPicture: (row: InventoryItem) => void;
};

/** One stock row, with a thin level bar along its bottom edge. */
export function ItemCard({ row, rows, canEdit, onEdit, onSetAlert, onPicture }: ItemCardProps) {
  const status = stockStatus(row);

  return (
    <article style={categoryColor(row.category.code)} className="relative grid min-w-0 content-start gap-3 overflow-hidden rounded-sm border border-border bg-card p-3.5 pb-4.5">
      <div className="flex min-w-0 items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-start gap-2.5">
          <ItemImage url={row.imageUrl} categoryCode={row.category.code} name={row.name} size="lg" />
          <div className="min-w-0">
            <h3 className="leading-tight font-semibold text-foreground">{row.name}</h3>
            <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">{row.location.name}</p>
          </div>
        </div>
        <StatusBadge status={status} />
      </div>
      <p className="font-mono text-[28px] leading-none font-medium tracking-tight text-foreground tabular-nums">
        {formatQuantity(row.availableQuantity)}
        <small className="ml-1.25 text-[13px] font-normal tracking-normal text-muted-foreground">{row.unit}</small>
      </p>
      <div className="flex min-h-7.5 items-center justify-between gap-2">
        <span className="min-w-0 font-mono text-[11.5px] leading-snug text-muted-foreground">
          {row.lowStockThreshold !== null ? `Alert at ${formatQuantity(row.lowStockThreshold)}` : "No alert set"}
          <br />
          Updated {dateFormat.format(new Date(row.updatedAt))}
        </span>
        {canEdit && (
          <span className="flex shrink-0 gap-1">
            <Button variant="ghost" size="sm" className="rounded-sm" onClick={() => onEdit(row)} aria-label={`Edit quantity of ${row.name} at ${row.location.name}`}>
              Edit
            </Button>
            <Button variant="ghost" size="icon-sm" className="rounded-sm" onClick={() => onSetAlert(row)} aria-label={`Set alert level for ${row.name} at ${row.location.name}`}>
              <BellIcon aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon-sm" className="rounded-sm" onClick={() => onPicture(row)} aria-label={`Picture of ${row.name} at ${row.location.name}`}>
              <ImageIcon aria-hidden="true" />
            </Button>
          </span>
        )}
      </div>
      <StockMeter value={stockLevel(row, rows)} bad={status === "low" || status === "out"} tick={row.lowStockThreshold !== null} />
    </article>
  );
}
