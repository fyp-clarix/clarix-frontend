import type { ProposedAction, Recommendation, ScoreBreakdown } from "@/lib/api";
import { urgencyTone, type UrgencyTone } from "./urgency";

// How pressing a suggestion is, for colour and order on the dashboard. Stock matches and shortages carry the item's
// urgency score; volunteer suggestions and review flags have none, so their kind sets a default.

const DEFAULT_SCORE: Partial<Record<Recommendation["type"], number>> = {
  SHORTAGE_ALERT: 60,
  REVIEW_FLAG: 50,
  RESOURCE_MATCH: 45,
  VOLUNTEER_MATCH: 35,
};

type Scored = Pick<Recommendation, "type" | "scoreBreakdown">;

/** 0–100: the item's urgency when the agent scored it, else the kind's default. */
export function priorityScore(r: Scored): { score: number; scored: boolean } {
  const urgency = (r.scoreBreakdown as ScoreBreakdown | null)?.urgency;
  return typeof urgency === "number"
    ? { score: urgency, scored: true }
    : { score: DEFAULT_SCORE[r.type] ?? 30, scored: false };
}

export const priorityTone = (r: Scored): UrgencyTone =>
  urgencyTone(priorityScore(r).score);

export const PRIORITY_LABEL: Record<UrgencyTone, string> = {
  high: "High priority",
  mid: "Medium priority",
  low: "Low priority",
};

/** A few words on what the suggestion is about, from the names the backend sends with it. */
export function suggestionHeadline(
  r: Pick<Recommendation, "type" | "proposedAction" | "subject">,
): { title: string; detail: string | null } {
  const { itemDescription, requestTitle, eventTitle } = r.subject;
  const item = itemDescription ?? "an item";
  const detail = [requestTitle, eventTitle].filter(Boolean).join(" · ") || null;
  const action = r.proposedAction as ProposedAction;
  switch (r.type) {
    case "RESOURCE_MATCH":
      return { title: `Stock for ${item}`, detail };
    case "SHORTAGE_ALERT":
      return { title: `Short of ${item}`, detail };
    case "VOLUNTEER_MATCH":
      return { title: `Volunteers for ${item}`, detail };
    case "REVIEW_FLAG":
      return action.kind === "SUSPICIOUS_APPEAL"
        ? { title: "An appeal may need a look", detail: null }
        : action.kind === "SUSPICIOUS_EVIDENCE"
          ? { title: "Delivery proof may need a look", detail: eventTitle }
          : { title: "Possible duplicate request", detail: eventTitle };
    default:
      return { title: "Suggestion", detail };
  }
}
