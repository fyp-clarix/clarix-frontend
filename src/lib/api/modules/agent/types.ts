import type { paths } from "../../schema";
import type { Json } from "../../types";

type List = Json<paths["/api/v1/recommendations"]["get"]["responses"][200]>;
type Urgency = Json<paths["/api/v1/events/{eventId}/urgency"]["get"]["responses"][200]>;

export type Recommendation = Json<paths["/api/v1/recommendations/{recommendationId}"]["get"]["responses"][200]>;
export type RecommendationStatus = Recommendation["status"];
export type RecommendationType = Recommendation["type"];
export type RecommendationPage = List;
export type ListRecommendationsParams = { status?: RecommendationStatus; eventId?: string; page?: number; pageSize?: number };

/** What the agent carried out after someone approved it, newest approval first (GET /agent/actions). */
export type AgentActionPage = Json<paths["/api/v1/agent/actions"]["get"]["responses"][200]>;
export type AgentAction = AgentActionPage["items"][number];
/** How it was approved: a tap on a nudge, a confirm card in chat, or a suggestion approved on its page. */
export type AgentActionSource = AgentAction["source"];
export type AgentActionOutcome = AgentAction["outcome"];
/** `eventId: null` asks for General (changes that belong to no event); leaving it out asks for every event. */
export type ListAgentActionsParams = { eventId?: string | null; source?: AgentActionSource; page?: number; pageSize?: number };

export type UrgencyScore = Urgency["items"][number];
export type EventBriefing = Json<paths["/api/v1/events/{eventId}/briefing"]["get"]["responses"][200]>;
export type OverrideUrgencyBody = { score: number; reason: string };

// OpenAPI leaves these JSON blobs untyped; their shapes come from the agents service (clarix-agents graphs/background
// and rules/). Every field is optional here so an older or newer agent never breaks a page.

/** RESOURCE_MATCH and SHORTAGE_ALERT reasoning (FR-15). */
export type StockCandidate = { owner?: string; stock_name?: string; distance_km?: number; drain?: number; cost?: number; quantity?: number; chosen?: boolean };
export type VolunteerCandidate = { membershipId?: string; name?: string; activeMissions?: number };
export type ScoreBreakdown = {
  urgency?: number;
  need?: number;
  covered?: number;
  shortfall?: number;
  candidates?: (StockCandidate & VolunteerCandidate)[];
};
export type ProposedAction = {
  portions?: { stockContributionId?: string; itemId?: string; quantity?: number | string }[];
  organizations?: { organizationId?: string; name?: string; available?: number }[];
  shortfall?: number;
  unit?: string;
  missionId?: string;
  membershipIds?: string[];
  kind?: "DUPLICATE" | "SUSPICIOUS_APPEAL" | "SUSPICIOUS_EVIDENCE";
  requestIds?: string[];
  requestId?: string;
  reason?: string;
  reasons?: string[];
  titleSimilarity?: number;
  /** SUSPICIOUS_EVIDENCE: what an AI saw in the photos, when it looked. */
  photoReview?: { confidence?: number; notes?: string[] };
};
/** An urgency score's parts, in points out of 100, plus flags such as "short description". */
export type UrgencyBreakdown = { needType?: number; unmet?: number; waiting?: number; scale?: number; whoWhere?: number; flags?: string[] };
/** The figures a briefing was written from. */
export type BriefingFacts = {
  openRequests?: number;
  pendingSuggestions?: number;
  mostUrgent?: { title?: string; score?: number }[];
  coverage?: { category?: string; unit?: string; needed?: number; covered?: number }[];
  shortages?: { item?: string; shortfall?: number; unit?: string }[];
  missions?: Record<string, number>;
};
