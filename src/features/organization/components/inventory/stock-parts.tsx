import { cn } from "@/lib/utils";
import {
  CategoryChip,
  categoryColor,
} from "@/components/display/category-chip";
import {
  CircleCheckIcon,
  CircleXIcon,
  BellOffIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react";
import type { StockStatus } from "../../lib/inventory-stock";

export { CategoryChip, categoryColor };

export const sectionLabel =
  "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

const STATUS: Record<
  StockStatus,
  { label: string; icon: LucideIcon; className: string }
> = {
  ok: { label: "OK", icon: CircleCheckIcon, className: "text-chart-2" },
  low: {
    label: "Running low",
    icon: TriangleAlertIcon,
    className: "text-destructive",
  },
  out: {
    label: "Out of stock",
    icon: CircleXIcon,
    className: "bg-destructive text-background",
  },
  unset: {
    label: "No alert level",
    icon: BellOffIcon,
    className: "text-muted-foreground",
  },
};

export function StatusBadge({ status }: { status: StockStatus }) {
  const { label, icon: Icon, className } = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-sm px-1.5 py-1 font-mono text-[11.5px] leading-none font-medium whitespace-nowrap",
        className,
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      {label}
    </span>
  );
}

type StockMeterProps = {
  /** From 0 to 1. */
  value?: number;
  bad?: boolean;
  /** Shows the alert tick at 25%. */
  tick?: boolean;
};

/** The thin bar along a card's bottom edge. The card needs `relative` and enough bottom padding. */
export function StockMeter({ value = 0, bad, tick }: StockMeterProps) {
  return (
    <div
      className="absolute inset-x-0 bottom-0 h-1.25 bg-secondary"
      aria-hidden="true"
    >
      <i
        className={cn(
          "absolute inset-y-0 left-0 transition-[width] duration-200 motion-reduce:transition-none",
          bad ? "bg-destructive" : "bg-(--c)",
        )}
        style={{ width: `${(value * 100).toFixed(1)}%` }}
      />
      {tick && (
        <b
          className="absolute -top-0.5 bottom-0 left-1/4 w-0.5 bg-foreground"
          title="Alert level"
        />
      )}
    </div>
  );
}
