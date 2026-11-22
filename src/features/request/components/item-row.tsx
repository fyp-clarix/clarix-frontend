import { CategoryChip } from "@/features/organization/components/inventory/stock-parts";
import type { PublicRequestItem } from "@/lib/api";
import type { ReactNode } from "react";
import { ITEM_TYPE_LABEL } from "../constants";
import { ItemProgress } from "./item-progress";

/** One requested item: its category, what is needed and its progress. The managing view adds an action. */
export function ItemRow({ item, action }: { item: PublicRequestItem; action?: ReactNode }) {
  return (
    <li className="grid gap-2.5 py-3 first:pt-0 last:pb-0">
      <div className="flex items-start gap-2.5">
        <CategoryChip code={item.category.code} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">{item.description}</p>
          <p className="font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
            {item.category.name} · {ITEM_TYPE_LABEL[item.type]}
            {item.status !== "OPEN" && ` · ${item.status === "TARGET_MET" ? "Target met" : "Closed"}`}
          </p>
        </div>
        {action}
      </div>
      <ItemProgress progress={item.progress} target={item.targetQuantity} unit={item.unit} />
    </li>
  );
}
