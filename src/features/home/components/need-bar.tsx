import type { EventItemCounts } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * How an event's request items stand: met, underway (something committed or completed) and still open.
 * Counts items, never quantities, so different units are never added together.
 */
export function NeedBar({
  counts,
  labelled = true,
  onImage = false,
  hero = false,
  className,
}: {
  counts: EventItemCounts;
  labelled?: boolean;
  onImage?: boolean;
  /** The home slider's large bar: thicker, the met part glowing with light flowing along it. */
  hero?: boolean;
  className?: string;
}) {
  const total = counts.met + counts.underway + counts.open;
  const width = (n: number) => `${total ? (n / total) * 100 : 0}%`;
  const label = total ? `${counts.met} items met, ${counts.underway} underway, ${counts.open} still open` : "No items requested yet";

  return (
    <div className={cn("grid gap-1.5", className)}>
      {hero ? (
        <div role="img" aria-label={label} className="flex h-3.5 rounded-full bg-white/20 p-0.5 backdrop-blur-sm">
          <span
            className="relative h-full overflow-hidden rounded-full bg-linear-to-r from-[#4a8a6f] to-[#8fd3b0] motion-safe:animate-[need-glow_2.4s_ease-in-out_infinite,grow_1.1s_ease-out]"
            style={{ width: width(counts.met) }}
          >
            <span className="absolute inset-y-0 left-0 w-2/5 bg-linear-to-r from-transparent via-white/70 to-transparent motion-safe:animate-[need-flow_2.2s_ease-in-out_infinite] motion-reduce:hidden" />
          </span>
          <span className="h-full rounded-r-full bg-[#8fd3b0]/45 motion-safe:animate-[grow_1.1s_ease-out]" style={{ width: width(counts.underway) }} />
        </div>
      ) : (
        <div role="img" aria-label={label} className={cn("flex h-1.5 overflow-hidden rounded-full", onImage ? "bg-white/20" : "bg-muted-foreground/20")}>
          <span className="h-full bg-chart-2" style={{ width: width(counts.met) }} />
          <span className="h-full bg-[repeating-linear-gradient(-45deg,var(--chart-2)_0_3px,color-mix(in_srgb,var(--chart-2)_45%,transparent)_3px_6px)]" style={{ width: width(counts.underway) }} />
        </div>
      )}
      {labelled && (
        <p className={cn("flex flex-wrap gap-x-3 gap-y-0.5 text-xs", hero ? "text-white/85" : "text-muted-foreground")} aria-hidden="true">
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
