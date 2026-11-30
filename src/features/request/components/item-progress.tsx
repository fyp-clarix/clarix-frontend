import type { ItemProgress as Progress } from "@/lib/api";
import { formatQuantity } from "@/lib/quantity";
import { displayUnit } from "@/lib/token-amount";
import { progressShares } from "../lib/progress";

/**
 * An item's progress toward its target: completed (solid) and committed (lighter, reserved but not yet
 * delivered) are kept apart, as the fulfilment journey requires, with what is still available below.
 */
export function ItemProgress({ progress, target, unit: rawUnit }: { progress: Progress; target: string; unit: string }) {
  const unit = displayUnit(rawUnit);
  const { completed, committed } = progressShares(progress, target);

  return (
    <div className="grid gap-1.5">
      <div
        className="flex h-1.5 overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={`${formatQuantity(progress.completedQuantity)} completed and ${formatQuantity(progress.committedQuantity)} committed of ${formatQuantity(target)} ${unit}`}
      >
        <span className="bg-chart-2" style={{ width: `${completed}%` }} />
        <span className="bg-chart-2/45" style={{ width: `${committed}%` }} />
      </div>
      <p className="flex flex-wrap justify-between gap-x-3 font-mono text-xs text-muted-foreground tabular-nums">
        <span>
          {formatQuantity(progress.completedQuantity)} of {formatQuantity(target)} {unit}
          {progress.committedQuantity !== "0" && ` · ${formatQuantity(progress.committedQuantity)} committed`}
        </span>
        <span className="text-foreground">{formatQuantity(progress.availableQuantity)} still needed</span>
      </p>
    </div>
  );
}
