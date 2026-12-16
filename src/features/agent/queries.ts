"use client";

import { refreshAid } from "@/lib/refresh-aid";
import {
  agentApi,
  ApiError,
  queryKeys,
  type ListAgentActionsParams,
  type ListRecommendationsParams,
  type OverrideUrgencyBody,
} from "@/lib/api";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const SUGGESTIONS_PAGE_SIZE = 10;

export function useRecommendations(
  params: ListRecommendationsParams,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.recommendation.list(params),
    queryFn: () => agentApi.listRecommendations(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export const HISTORY_PAGE_SIZE = 20;

/** What Sirius carried out after an approval. 403 (not a coordinator or admin) is final, so it isn't retried. */
export function useAgentActions(params: ListAgentActionsParams) {
  return useQuery({
    queryKey: queryKeys.agentAction.list(params),
    queryFn: () => agentApi.listAgentActions(params),
    placeholderData: keepPreviousData,
    retry: (n, e) => !(e instanceof ApiError && e.status === 403) && n < 2,
  });
}

export function useRecommendation(id: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.recommendation.detail(id),
    queryFn: () => agentApi.getRecommendation(id),
    enabled,
  });
}

export function useDecideRecommendation(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ approve, reason }: { approve: boolean; reason: string }) =>
      agentApi.decideRecommendation(id, approve, reason),
    onSuccess: (r) => qc.setQueryData(queryKeys.recommendation.detail(id), r),
    // 409: already decided or out of date; read the lists again either way. An approval proposes stock or offers
    // volunteers, so everything aid-related is read again.
    onSettled: () => refreshAid(qc),
  });
}

export function useEventUrgency(
  eventId: string | null | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.urgency.event(eventId ?? ""),
    queryFn: () => agentApi.getEventUrgency(eventId!),
    enabled: enabled && !!eventId,
    retry: (n, e) =>
      !(e instanceof ApiError && (e.status === 403 || e.status === 404)) &&
      n < 2,
  });
}

export function useAppealUrgency(enabled = true) {
  return useQuery({
    queryKey: queryKeys.urgency.appeals(),
    queryFn: agentApi.getAppealUrgency,
    enabled,
  });
}

export function useOverrideUrgency() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      requestId,
      body,
    }: {
      requestId: string;
      body: OverrideUrgencyBody | null;
    }) =>
      body
        ? agentApi.overrideUrgency(requestId, body)
        : agentApi.clearUrgencyOverride(requestId),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.urgency.all }),
  });
}

export function useEventBriefing(eventId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.briefing.event(eventId),
    queryFn: () => agentApi.getEventBriefing(eventId),
    enabled,
    // 404: no briefing yet. It refreshes hourly at most, with no push.
    retry: (n, e) =>
      !(e instanceof ApiError && (e.status === 403 || e.status === 404)) &&
      n < 2,
    staleTime: 10 * 60_000,
  });
}
