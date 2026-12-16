import type {
  AgentActionOutcome,
  AgentActionSource,
  RecommendationStatus,
  RecommendationType,
} from "@/lib/api";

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

/** Status filter tabs of the suggestions list (the Agent page's "Needs you" view), in order. */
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

/** How a change in the history was approved, as a filter label. */
export const ACTION_SOURCE: Record<AgentActionSource, string> = {
  NUDGE: "Nudges",
  CHAT: "Chat",
  SUGGESTION: "Suggestions",
};

/** The same, said of one change: "Approved by Aina · from a nudge". */
export const ACTION_APPROVAL: Record<AgentActionSource, string> = {
  NUDGE: "from a nudge",
  CHAT: "confirmed in chat",
  SUGGESTION: "approved suggestion",
};

export const ACTION_SOURCES: AgentActionSource[] = [
  "NUDGE",
  "CHAT",
  "SUGGESTION",
];

/** NOT_RUN: approved, then withdrawn before anything was sent. UNKNOWN: sent, and never reported back. */
export const ACTION_OUTCOME: Record<AgentActionOutcome, string> = {
  DONE: "Done",
  FAILED: "Didn't go through",
  NOT_RUN: "Not carried out",
  UNKNOWN: "Outcome not recorded",
};
