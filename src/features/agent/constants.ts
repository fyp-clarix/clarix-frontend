import type { RecommendationStatus, RecommendationType } from "@/lib/api";

export const SUGGESTION_KIND: Partial<Record<RecommendationType, string>> = {
  RESOURCE_MATCH: "Stock suggestion",
  SHORTAGE_ALERT: "Shortage",
  VOLUNTEER_MATCH: "Volunteer suggestion",
  REVIEW_FLAG: "Needs a look",
};

export const SUGGESTION_STATUS: Record<RecommendationStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  STALE: "Out of date",
};

/** Status filter tabs on the Suggestions page, in order. */
export const STATUS_TABS: RecommendationStatus[] = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "STALE",
];

/** Shortages and review flags are acknowledge-only: approving them executes nothing. */
export const ACKNOWLEDGE_ONLY: readonly RecommendationType[] = [
  "SHORTAGE_ALERT",
  "REVIEW_FLAG",
];
