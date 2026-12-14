import { Receipts } from "@/features/donation/components/receipts";
import { CategoryChip } from "@/features/organization/components/inventory/stock-parts";
import type { PublicRequestItem } from "@/lib/api";
import { plural } from "@/lib/quantity";
import { LiveFlashLi } from "@/components/display/live-flash-li";
import { ImageIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ITEM_TYPE_LABEL } from "../constants";
import { ItemProgress } from "./item-progress";

/**
 * One requested item: its category, what is needed, its progress, whether proof is attached (a count only; the photos
 * stay on the mission page) and, for funds, the donations received. Callers add an action (Edit, Donate) and the item's
 * portions below.
 */
export function ItemRow({
  item,
  action,
  children,
}: {
  item: PublicRequestItem;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <LiveFlashLi
      value={`${item.status}:${item.progress.completedQuantity}:${item.progress.committedQuantity}:${item.progress.pendingQuantity}:${item.proof.completedPortions}`}
      className="-mx-2 grid gap-2.5 rounded-sm px-2 py-3 first:pt-0 last:pb-0"
    >
      <div className="flex items-start gap-2.5">
        <CategoryChip code={item.category.code} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">
            {item.description}
          </p>
          <p className="font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
            {item.category.name} · {ITEM_TYPE_LABEL[item.type]}
            {item.status !== "OPEN" &&
              ` · ${item.status === "TARGET_MET" ? "Target met" : "Closed"}`}
          </p>
        </div>
        {action}
      </div>
      <ItemProgress
        progress={item.progress}
        target={item.targetQuantity}
        unit={item.unit}
      />
      {item.proof.completedPortions > 0 && (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-chart-2">
          <ImageIcon className="size-3.5" aria-hidden="true" />
          Proof attached · {plural(item.proof.photoCount, "photo")}
          <span className="rounded-full border border-dashed border-border px-2 font-mono text-[10.5px] text-muted-foreground">
            {item.proof.label}
          </span>
        </p>
      )}
      {item.type === "FUNDS" && <Receipts receipts={item.receipts} />}
      {children}
    </LiveFlashLi>
  );
}
