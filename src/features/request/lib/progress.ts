import type { ItemProgress } from "@/lib/api";
import { toMilli } from "@/lib/quantity";

const ZERO = BigInt(0);

// A share of the target as a percentage for a bar's width. Exact thousandths in, a capped number out.
function share(part: string, target: string) {
  const whole = toMilli(target);
  if (whole === ZERO) return 0;
  return Math.min(100, Number((toMilli(part) * BigInt(10000)) / whole) / 100);
}

/** Completed and committed widths of an item's bar; committed starts where completed ends. */
export function progressShares(progress: ItemProgress, target: string) {
  const completed = share(progress.completedQuantity, target);
  return {
    completed,
    committed: Math.min(
      100 - completed,
      share(progress.committedQuantity, target),
    ),
  };
}

export const hasNeed = (progress: ItemProgress) =>
  toMilli(progress.availableQuantity) > ZERO;

type Shareable = {
  status: string;
  targetQuantity: string;
  progress: ItemProgress;
};

/**
 * One bar for a whole request: the average completed and committed share of its items that aren't closed. Items differ
 * in unit, so shares are averaged, never quantities added.
 */
export function requestShares(items: Shareable[]) {
  const live = items.filter((item) => item.status !== "CLOSED");
  if (live.length === 0) return { completed: 0, committed: 0 };
  let completed = 0;
  let committed = 0;
  for (const item of live) {
    const shares =
      item.status === "TARGET_MET"
        ? { completed: 100, committed: 0 }
        : progressShares(item.progress, item.targetQuantity);
    completed += shares.completed;
    committed += shares.committed;
  }
  return {
    completed: Math.round(completed / live.length),
    committed: Math.round(committed / live.length),
  };
}
