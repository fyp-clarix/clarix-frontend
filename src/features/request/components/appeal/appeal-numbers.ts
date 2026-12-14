import type { PublicAppeal } from "@/lib/api";
import { toMilli } from "@/lib/quantity";

/** Raised as a whole percentage of the target, capped at 100. */
export function appealShare(appeal: Pick<PublicAppeal, "funding">): number {
  const target = toMilli(appeal.funding.target);
  if (target === BigInt(0)) return 0;
  return Math.min(
    100,
    Number((toMilli(appeal.funding.raised) * BigInt(100)) / target),
  );
}

/** "Today", "1 day", "5 days": how long an appeal has been open. */
export function ageLabel(createdAt: string, now: number): string {
  const days = Math.floor((now - new Date(createdAt).getTime()) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "1 day" : `${days} days`;
}
