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
  return { completed, committed: Math.min(100 - completed, share(progress.committedQuantity, target)) };
}

export const hasNeed = (progress: ItemProgress) => toMilli(progress.availableQuantity) > ZERO;
