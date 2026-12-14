import { TriangleAlertIcon } from "lucide-react";
import Link from "next/link";
import {
  formatQuantity,
  needsAttention,
  plural,
  stockStatus,
  unitTotals,
} from "../../../lib/inventory-stock";
import type { Category, InventoryItem } from "@/lib/api";
import { CategoryChip, categoryColor, StockMeter } from "../stock-parts";

type CategoryCardProps = {
  category: Category;
  rows: InventoryItem[];
  href: string;
  /** Wording for an empty category: there may be stock elsewhere when a site filter is on. */
  emptyLabel: string;
};

const card =
  "relative grid min-w-0 content-start gap-3 overflow-hidden rounded-sm border border-border bg-card p-3.5 pb-4.5 transition-colors hover:border-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** One category: what it holds per unit and how many items are healthy. The whole card links to the category's page. */
export function CategoryCard({
  category,
  rows,
  href,
  emptyLabel,
}: CategoryCardProps) {
  if (rows.length === 0) {
    return (
      <Link
        href={href}
        className={`${card} opacity-70`}
        style={categoryColor(category.code)}
      >
        <div className="flex min-w-0 items-start gap-2.5">
          <CategoryChip code={category.code} />
          <div className="min-w-0">
            <h3 className="leading-tight font-semibold text-foreground">
              {category.name}
            </h3>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              {category.supportedType === "SERVICE" ? "Service" : "Goods"}
            </p>
          </div>
        </div>
        <p className="font-mono text-xs text-muted-foreground">{emptyLabel}</p>
        <StockMeter />
      </Link>
    );
  }

  const sites = new Set(rows.map((r) => r.location.id)).size;
  const attention = rows.filter(needsAttention).length;
  // Rows with no alert level can't be judged, except an empty one, which is out of stock either way.
  const judged = rows.filter((r) => stockStatus(r) !== "unset");
  const ok = judged.filter((r) => stockStatus(r) === "ok").length;

  return (
    <Link href={href} className={card} style={categoryColor(category.code)}>
      <div className="flex min-w-0 items-start gap-2.5">
        <CategoryChip code={category.code} />
        <div className="min-w-0">
          <h3 className="leading-tight font-semibold text-foreground">
            {category.name}
          </h3>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            {plural(rows.length, "item")} · {plural(sites, "site")}
          </p>
        </div>
      </div>
      <div className="grid gap-px font-mono text-lg leading-snug font-medium text-foreground tabular-nums">
        {unitTotals(rows).map(({ unit, total }) => (
          <span key={unit}>
            {formatQuantity(total)}
            <small className="ml-1 text-[12.5px] font-normal text-muted-foreground">
              {unit}
            </small>
          </span>
        ))}
      </div>
      <div className="flex min-h-4.5 items-center justify-between gap-2 font-mono text-xs text-muted-foreground">
        {attention > 0 ? (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-destructive">
            <TriangleAlertIcon className="size-3" aria-hidden="true" />
            {attention} need{attention === 1 ? "s" : ""} attention
          </span>
        ) : (
          <span />
        )}
        <span className="whitespace-nowrap">
          {judged.length ? `${ok} of ${judged.length} OK` : "No alert levels"}
        </span>
      </div>
      <StockMeter value={judged.length ? ok / judged.length : 0} />
    </Link>
  );
}
