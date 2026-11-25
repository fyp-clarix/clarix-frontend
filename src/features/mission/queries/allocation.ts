import { eventApi, eventAssignmentApi, missionApi, queryKeys, requestApi, type ListEventAssignmentsParams, type ListMissionsParams, type ProposeAssignmentBody } from "@/lib/api";
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

// The lead's allocation area and the stock owner's decisions.

/** The event's declared stock. Same cache entry as the event pages. */
export function useEventStock(eventId: string) {
  return useQuery({ queryKey: queryKeys.event.detail(eventId), queryFn: () => eventApi.getEvent(eventId) });
}

/** The event's requests and their items' progress. Same cache entry as the public event page. */
export function useEventNeeds(eventId: string) {
  return useQuery({ queryKey: queryKeys.request.publicEvent(eventId), queryFn: () => requestApi.getPublicEvent(eventId) });
}

export function useEventAssignments(orgId: string, eventId: string, params: ListEventAssignmentsParams) {
  return useQuery({
    queryKey: queryKeys.eventAssignment.event(orgId, eventId, params),
    queryFn: () => eventAssignmentApi.listEventAssignments(orgId, eventId, params),
    placeholderData: keepPreviousData,
  });
}

export function useOwnerAssignments(orgId: string, params: ListEventAssignmentsParams) {
  return useQuery({
    queryKey: queryKeys.eventAssignment.owner(orgId, params),
    queryFn: () => eventAssignmentApi.listOwnerAssignments(orgId, params),
    placeholderData: keepPreviousData,
  });
}

export function useEventMissions(orgId: string, eventId: string, params: ListMissionsParams) {
  return useQuery({
    queryKey: queryKeys.mission.event(orgId, eventId, params),
    queryFn: () => missionApi.listEventMissions(orgId, eventId, params),
    placeholderData: keepPreviousData,
  });
}

// A proposal touches only proposals; an acceptance also takes stock, adds a mission and commits part of an item.
const refreshProposals = (client: QueryClient, orgId: string) => client.invalidateQueries({ queryKey: queryKeys.eventAssignment.all(orgId) });

export function useProposeAssignment(orgId: string, eventId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ProposeAssignmentBody) => eventAssignmentApi.proposeAssignment(orgId, eventId, body),
    onSuccess: () => refreshProposals(client, orgId),
    // A refusal ("More than the item still needs", "…stock has left") means the figures shown were stale.
    onError: () =>
      Promise.all([
        refreshProposals(client, orgId),
        client.invalidateQueries({ queryKey: queryKeys.event.detail(eventId) }),
        client.invalidateQueries({ queryKey: queryKeys.request.publicEvent(eventId) }),
      ]),
  });
}

export function useWithdrawAssignment(orgId: string, eventId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: string) => eventAssignmentApi.withdrawAssignment(orgId, eventId, assignmentId),
    onSettled: () => refreshProposals(client, orgId),
  });
}

export function useAcceptAssignment(orgId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: string) => eventAssignmentApi.acceptAssignment(orgId, assignmentId),
    onSettled: () =>
      Promise.all([
        refreshProposals(client, orgId),
        client.invalidateQueries({ queryKey: queryKeys.mission.all }),
        client.invalidateQueries({ queryKey: queryKeys.event.all }),
        client.invalidateQueries({ queryKey: queryKeys.request.all }),
      ]),
  });
}

export function useRejectAssignment(orgId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: string) => eventAssignmentApi.rejectAssignment(orgId, assignmentId),
    onSettled: () => refreshProposals(client, orgId),
  });
}
