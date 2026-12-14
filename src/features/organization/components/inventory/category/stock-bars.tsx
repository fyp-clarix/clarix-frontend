"use client";

import { cn } from "@/lib/utils";
import { TriangleAlertIcon } from "lucide-react";
import {
  formatQuantity,
  type StockBarGroup,
} from "../../../lib/inventory-stock";
import { sectionLabel } from "../stock-parts";

type StockBarsProps = {
  groups: StockBarGroup[];
  selectedKey?: string;
  /** Makes each row a button, for filtering by that row. */
  onSelect?: (key: string) => void;
};

/** Horizontal bars, one group per unit and scaled within it, because kg and litres can't share a scale. */
export function StockBars({ groups, selectedKey, onSelect }: StockBarsProps) {
  return groups.map(({ unit, bars }) => {
    const largest = Math.max(1, ...bars.map((bar) => Number(bar.total)));
    return (
      <div key={unit} className="grid gap-2">
        <span className={sectionLabel}>{unit}</span>
        {bars.map((bar) => {
          const label = `${bar.label}: ${formatQuantity(bar.total)} ${unit}`;
          const row =
            "grid w-full grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_5.75rem] items-center gap-2.5 py-0.5 text-left text-[13px]";
          const body = (
            <>
              <span
                className={cn(
                  "leading-tight wrap-anywhere text-foreground/80",
                  selectedKey === bar.key && "font-semibold text-foreground",
                )}
              >
                {bar.label}
              </span>
              <span className="h-2 overflow-hidden rounded-r bg-secondary">
                <i
                  className="block h-full min-w-0.5 rounded-r bg-(--c) transition-[width] duration-200 motion-reduce:transition-none"
                  style={{
                    width: `${((Number(bar.total) / largest) * 100).toFixed(1)}%`,
                  }}
                />
              </span>
              <span className="flex items-center justify-end gap-1.25 font-mono text-[12.5px] font-medium whitespace-nowrap text-foreground tabular-nums">
                {bar.attention && (
                  <TriangleAlertIcon
                    className="size-3 text-destructive"
                    aria-hidden="true"
                  />
                )}
                {formatQuantity(bar.total)}
              </span>
            </>
          );
          return onSelect ? (
            <button
              key={bar.key}
              type="button"
              title={label}
              aria-pressed={selectedKey === bar.key}
              onClick={() => onSelect(bar.key)}
              className={cn(
                row,
                "rounded-sm hover:[&>span:first-child]:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
              )}
            >
              {body}
            </button>
          ) : (
            <div key={bar.key} title={label} className={row}>
              {body}
            </div>
          );
        })}
      </div>
    );
  });
}
