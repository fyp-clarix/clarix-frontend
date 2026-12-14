"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { InventoryItem } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BellIcon, ImageIcon, PencilIcon, XIcon } from "lucide-react";
import { formatQuantity, stockStatus } from "../../../lib/inventory-stock";
import { ItemImage } from "../item-image";
import { sectionLabel, StatusBadge } from "../stock-parts";

const FILL = {
  ok: "bg-chart-2",
  unset: "bg-chart-3",
  low: "bg-[#b07a2a]",
  out: "bg-destructive",
} as const;
const num = (value: string) => Number.parseFloat(value) || 0;

type ItemModalProps = {
  row: InventoryItem | null;
  canEdit: boolean;
  onClose: () => void;
  onEdit: (row: InventoryItem) => void;
  onSetAlert: (row: InventoryItem) => void;
  onPicture: (row: InventoryItem) => void;
};

/** One stock row in full: its picture, a big tank with the alert line, the facts, and the edit actions. */
export function ItemModal({
  row,
  canEdit,
  onClose,
  onEdit,
  onSetAlert,
  onPicture,
}: ItemModalProps) {
  return (
    <Dialog open={row !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-3rem)] gap-0 overflow-y-auto rounded-md p-0 sm:max-w-[860px] max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none"
      >
        {row && (
          <Body
            row={row}
            canEdit={canEdit}
            onClose={onClose}
            onEdit={onEdit}
            onSetAlert={onSetAlert}
            onPicture={onPicture}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Body({
  row,
  canEdit,
  onClose,
  onEdit,
  onSetAlert,
  onPicture,
}: Omit<ItemModalProps, "row"> & { row: InventoryItem }) {
  const status = stockStatus(row);
  const quantity = num(row.availableQuantity);
  const alert =
    row.lowStockThreshold === null ? null : num(row.lowStockThreshold);
  const scale = alert !== null ? Math.max(quantity, alert * 2) : quantity || 1;
  const short = alert !== null && quantity <= alert ? alert - quantity : 0;

  return (
    <div className="grid md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <div className="grid content-between gap-4 bg-muted p-5">
        <span className={sectionLabel}>Picture</span>
        <div className="grid aspect-square place-items-center overflow-hidden rounded-md bg-secondary">
          <ItemImage
            url={row.imageUrl}
            categoryCode={row.category.code}
            name={row.name}
            size="xl"
            className="size-full object-cover"
          />
        </div>
        {canEdit && (
          <Button
            variant="outline"
            className="h-10 rounded-sm"
            onClick={() => onPicture(row)}
          >
            <ImageIcon aria-hidden="true" />
            Change picture
          </Button>
        )}
      </div>
      <div className="grid content-start gap-5 p-6 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div className="grid gap-1">
            <span className={sectionLabel}>
              {row.category.name} · {row.location.name}
            </span>
            <DialogTitle className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">
              {row.name}
            </DialogTitle>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-card transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-6">
          <span
            className="relative h-44 w-24 shrink-0 overflow-hidden rounded-t-2xl rounded-b-lg border-2 border-input bg-muted"
            aria-hidden="true"
          >
            <span
              className={cn(
                "absolute inset-x-0 bottom-0 opacity-85 motion-safe:animate-[tank-fill_900ms_ease-out]",
                FILL[status],
              )}
              style={{ height: `${Math.min(100, (quantity / scale) * 100)}%` }}
            />
            {alert !== null && (
              <span
                className="absolute -inset-x-0.5 border-t-2 border-dashed border-foreground"
                style={{ bottom: `${Math.min(100, (alert / scale) * 100)}%` }}
              />
            )}
          </span>
          <div className="grid gap-1.5">
            <span className="font-heading text-6xl leading-[0.9] font-extrabold text-foreground tabular-nums">
              {formatQuantity(row.availableQuantity)}{" "}
              <span className="text-2xl text-muted-foreground">{row.unit}</span>
            </span>
            <StatusBadge status={status} />
            {short > 0 && (
              <span className="text-sm text-muted-foreground">
                {formatQuantity(String(short))} more brings it back above the
                alert level
              </span>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 border-t border-border pt-4 text-sm">
          <div className="grid gap-0.5">
            <dt className={sectionLabel}>Site</dt>
            <dd>
              {row.location.name}
              {row.location.publicAddress && (
                <span className="block text-xs text-muted-foreground">
                  {row.location.publicAddress}
                </span>
              )}
            </dd>
          </div>
          <div className="grid gap-0.5">
            <dt className={sectionLabel}>Alert level</dt>
            <dd>
              {row.lowStockThreshold !== null
                ? `${formatQuantity(row.lowStockThreshold)} ${row.unit}`
                : "No alert set"}
            </dd>
          </div>
          <div className="grid gap-0.5">
            <dt className={sectionLabel}>Category</dt>
            <dd>
              {row.category.name} · counted in {row.unit}
            </dd>
          </div>
          <div className="grid gap-0.5">
            <dt className={sectionLabel}>Last updated</dt>
            <dd>{dateFormat.format(new Date(row.updatedAt))}</dd>
          </div>
        </dl>

        {canEdit && (
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              className="h-10 rounded-sm px-4"
              onClick={() => onSetAlert(row)}
            >
              <BellIcon aria-hidden="true" />
              Set alert
            </Button>
            <Button
              className="h-10 rounded-sm px-4"
              onClick={() => onEdit(row)}
            >
              <PencilIcon aria-hidden="true" />
              Update stock
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
