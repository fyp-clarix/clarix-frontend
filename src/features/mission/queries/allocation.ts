import {
  agentApi,
  ApiError,
  eventApi,
  eventAssignmentApi,
  missionApi,
  queryKeys,
  requestApi,
  type ListEventAssignmentsParams,
  type ListMissionsParams,
  type ProposeAssignmentBody,
} from "@/lib/api";
import { refreshAid } from "@/lib/refresh-aid";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

// The lead's allocation area and the stock owner's decisions.

/** The event's declared stock. Same cache entry as the event pages. */
export function useEventStock(eventId: string) {
  return useQuery({
    queryKey: queryKeys.event.detail(eventId),
    queryFn: () => eventApi.getEvent(eventId),
  });
}

/** The event's requests and their items' progress. Same cache entry as the public event page. */
export function useEventNeeds(eventId: string) {
  return useQuery({
    queryKey: queryKeys.request.publicEvent(eventId),
    queryFn: () => requestApi.getPublicEvent(eventId),
  });
}

export function useEventAssignments(
  orgId: string,
  eventId: string,
  params: ListEventAssignmentsParams,
) {
  return useQuery({
    queryKey: queryKeys.eventAssignment.event(orgId, eventId, params),
    queryFn: () =>
      eventAssignmentApi.listEventAssignments(orgId, eventId, params),
    placeholderData: keepPreviousData,
  });
}

export function useOwnerAssignments(
  orgId: string,
  params: ListEventAssignmentsParams,
) {
  return useQuery({
    queryKey: queryKeys.eventAssignment.owner(orgId, params),
    queryFn: () => eventAssignmentApi.listOwnerAssignments(orgId, params),
    placeholderData: keepPreviousData,
  });
}

export function useEventMissions(
  orgId: string,
  eventId: string,
  params: ListMissionsParams,
) {
  return useQuery({
    queryKey: queryKeys.mission.event(orgId, eventId, params),
    queryFn: () => missionApi.listEventMissions(orgId, eventId, params),
    placeholderData: keepPreviousData,
  });
}

/** The triage scores of the event's requests. Same cache entry as the urgency badges; members only. */
export function useEventUrgencyScores(eventId: string) {
  return useQuery({
    queryKey: queryKeys.urgency.event(eventId),
    queryFn: () => agentApi.getEventUrgency(eventId),
    enabled: !!eventId,
    retry: (n, e) =>
      !(e instanceof ApiError && (e.status === 403 || e.status === 404)) &&
      n < 2,
  });
}

// Every allocation change refreshes all aid data (see refreshAid): proposals, boards, item progress, stock,
// missions and the suggestions that depend on them.
export function useProposeAssignment(orgId: string, eventId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ProposeAssignmentBody) =>
      eventAssignmentApi.proposeAssignment(orgId, eventId, body),
    // Own stock is committed at once (takes stock, adds a mission); a refusal ("More than the item still needs")
    // means the figures shown were stale. Either way, read everything again.
    onSettled: () => refreshAid(client),
  });
}

export function useWithdrawAssignment(orgId: string, eventId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: string) =>
      eventAssignmentApi.withdrawAssignment(orgId, eventId, assignmentId),
    onSettled: () => refreshAid(client),
  });
}

export function useAcceptAssignment(orgId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: string) =>
      eventAssignmentApi.acceptAssignment(orgId, assignmentId),
    onSettled: () => refreshAid(client),
  });
}

export function useRejectAssignment(orgId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: string) =>
      eventAssignmentApi.rejectAssignment(orgId, assignmentId),
    onSettled: () => refreshAid(client),
  });
}
