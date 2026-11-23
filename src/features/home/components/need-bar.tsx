import type { EventItemCounts } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * How an event's request items stand: met, underway (something committed or completed) and still open.
 * Counts items, never quantities, so different units are never added together.
 */
export function NeedBar({ counts, labelled = true, onImage = false, className }: { counts: EventItemCounts; labelled?: boolean; onImage?: boolean; className?: string }) {
  const total = counts.met + counts.underway + counts.open;
  const width = (n: number) => `${total ? (n / total) * 100 : 0}%`;
  const label = total ? `${counts.met} items met, ${counts.underway} underway, ${counts.open} still open` : "No items requested yet";

  return (
    <div className={cn("grid gap-1.5", className)}>
      <div role="img" aria-label={label} className={cn("flex h-1.5 overflow-hidden rounded-full", onImage ? "bg-white/20" : "bg-muted-foreground/20")}>
        <span className="h-full bg-chart-2" style={{ width: width(counts.met) }} />
        <span className="h-full bg-[repeating-linear-gradient(-45deg,var(--chart-2)_0_3px,color-mix(in_srgb,var(--chart-2)_45%,transparent)_3px_6px)]" style={{ width: width(counts.underway) }} />
      </div>
      {labelled && (
        <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground" aria-hidden="true">
          {total ? (
            <>
              <span><b className="font-mono font-semibold tabular-nums">{counts.met}</b> met</span>
              <span><b className="font-mono font-semibold tabular-nums">{counts.underway}</b> underway</span>
              <span><b className="font-mono font-semibold tabular-nums">{counts.open}</b> still open</span>
            </>
          ) : (
            "No items requested yet"
          )}
        </p>
      )}
    </div>
  );
}
