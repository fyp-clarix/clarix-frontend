// Urgency bands for badges: red from 70, amber from 40 (docs/frontend-plan.md, Suggestions and urgency).

export type UrgencyTone = "high" | "mid" | "low";

export const urgencyTone = (score: number): UrgencyTone =>
  score >= 70 ? "high" : score >= 40 ? "mid" : "low";

export const URGENCY_LABEL: Record<UrgencyTone, string> = {
  high: "Urgent",
  mid: "Soon",
  low: "Can wait",
};

/** The breakdown's parts in the order they are shown, points out of 100. */
export const BREAKDOWN_PARTS = [
  ["needType", "Kind of need"],
  ["unmet", "Still unmet"],
  ["waiting", "Waiting time"],
  ["scale", "Scale"],
  ["whoWhere", "Who and where"],
] as const;
