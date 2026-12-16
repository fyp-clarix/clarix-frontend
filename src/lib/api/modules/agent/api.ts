import { api } from "../../client";
import { unwrap } from "../../errors";
import type { AgentActionPage, EventBriefing, ListAgentActionsParams, ListRecommendationsParams, OverrideUrgencyBody, Recommendation, RecommendationPage, UrgencyScore } from "./types";

// AgentModule: RecommendationController (/recommendations), UrgencyController (urgency scores, overrides and the
// event briefing) and AgentActionController (/agent/actions, the history of what was carried out after an approval).
// Agents suggest; nothing changes until a person approves. POST /recommendations is copilot-only.

/** The caller's organization's suggestions (the system admin: those with no organization), newest first. */
export async function listRecommendations({ status, eventId, page = 1, pageSize = 20 }: ListRecommendationsParams = {}): Promise<RecommendationPage> {
  const query = { status, eventId, limit: pageSize, offset: (page - 1) * pageSize };
  return unwrap(await api.GET("/api/v1/recommendations", { params: { query } }));
}

/**
 * Works out allocation and volunteer matches now, for the caller's organization's active events (or one event), so
 * the list read next is current. 403 for someone who can't review suggestions, 503 when the agents aren't available.
 */
export async function refreshRecommendations(eventId?: string): Promise<void> {
  unwrap(await api.POST("/api/v1/recommendations/refresh", { body: eventId ? { eventId } : {} }));
}

export async function getRecommendation(recommendationId: string): Promise<Recommendation> {
  return unwrap(await api.GET("/api/v1/recommendations/{recommendationId}", { params: { path: { recommendationId } } }));
}

/** Approve also acknowledges a shortage or a review flag. 409: already decided, or out of date (now STALE, nothing ran). */
export async function decideRecommendation(recommendationId: string, approve: boolean, reason: string): Promise<Recommendation> {
  const params = { path: { recommendationId } };
  return unwrap(
    approve
      ? await api.POST("/api/v1/recommendations/{recommendationId}/approve", { params, body: { reason } })
      : await api.POST("/api/v1/recommendations/{recommendationId}/reject", { params, body: { reason } }),
  );
}

/**
 * What the agent did after an approval, for the caller's organization (the system admin: what admins approved),
 * with every event that has history in `groups`. 403 for anyone but an organization's coordinators and admins.
 */
export async function listAgentActions({ eventId, source, page = 1, pageSize = 20 }: ListAgentActionsParams = {}): Promise<AgentActionPage> {
  const query = { eventId: eventId ?? undefined, general: eventId === null ? ("true" as const) : undefined, source, limit: pageSize, offset: (page - 1) * pageSize };
  return unwrap(await api.GET("/api/v1/agent/actions", { params: { query } }));
}

/** The newest score per open request, most urgent first. Members of organizations taking part, and the admin. */
export async function getEventUrgency(eventId: string): Promise<UrgencyScore[]> {
  return unwrap(await api.GET("/api/v1/events/{eventId}/urgency", { params: { path: { eventId } } })).items;
}

/** Appeals (requests with no event), for the system admin. */
export async function getAppealUrgency(): Promise<UrgencyScore[]> {
  return unwrap(await api.GET("/api/v1/admin/appeals/urgency")).items;
}

/** The event lead's lead coordinators (the system admin for appeals). 409: no score yet. */
export async function overrideUrgency(requestId: string, body: OverrideUrgencyBody): Promise<void> {
  unwrap(await api.POST("/api/v1/requests/{requestId}/urgency/override", { params: { path: { requestId } }, body }));
}

export async function clearUrgencyOverride(requestId: string): Promise<void> {
  unwrap(await api.DELETE("/api/v1/requests/{requestId}/urgency/override", { params: { path: { requestId } } }));
}

/** 404 also means no briefing yet. */
export async function getEventBriefing(eventId: string): Promise<EventBriefing> {
  return unwrap(await api.GET("/api/v1/events/{eventId}/briefing", { params: { path: { eventId } } }));
}
