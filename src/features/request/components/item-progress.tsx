import type { ItemProgress as Progress } from "@/lib/api";
import { ProgressBar } from "@/components/display/progress-bar";
import { formatQuantity } from "@/lib/quantity";
import { displayUnit } from "@/lib/token-amount";
import { progressShares } from "../lib/progress";
import { Loader2Icon } from "lucide-react";

/**
 * An item's progress toward its target: completed (solid) and committed (lighter, reserved but not yet
 * delivered) are kept apart, as the fulfilment journey requires, with what is still available below. Money is never
 * committed: a funds item's donations still waiting for their Sepolia receipt show as "{amount} confirming" with a
 * small spinner, outside the bar (2026-12-03).
 */
export function ItemProgress({
  progress,
  target,
  unit: rawUnit,
}: {
  progress: Progress;
  target: string;
  unit: string;
}) {
  const unit = displayUnit(rawUnit);
  const { completed, committed } = progressShares(progress, target);
  const confirming =
    !!progress.pendingQuantity && Number(progress.pendingQuantity) > 0;

  return (
    <div className="grid gap-1.5">
      <ProgressBar
        done={completed}
        underway={committed}
        label={`${formatQuantity(progress.completedQuantity)} completed and ${formatQuantity(progress.committedQuantity)} committed of ${formatQuantity(target)} ${unit}`}
      />
      <p className="flex flex-wrap justify-between gap-x-3 font-mono text-xs text-muted-foreground tabular-nums">
        <span>
          {formatQuantity(progress.completedQuantity)} of{" "}
          {formatQuantity(target)} {unit}
          {progress.committedQuantity !== "0" &&
            ` · ${formatQuantity(progress.committedQuantity)} committed`}
          {confirming && (
            <span className="ml-1 inline-flex items-center gap-1 text-primary">
              ·{" "}
              <Loader2Icon
                className="size-3 motion-safe:animate-spin"
                aria-hidden="true"
              />
              {formatQuantity(progress.pendingQuantity)} {unit} confirming
            </span>
          )}
        </span>
        <span className="text-foreground">
          {formatQuantity(progress.availableQuantity)} still needed
        </span>
      </p>
    </div>
  );
}
