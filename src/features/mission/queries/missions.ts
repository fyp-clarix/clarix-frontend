import { membershipApi, missionApi, queryKeys, type CancelMissionBody, type ListMissionsParams, type OfferVolunteerBody } from "@/lib/api";
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

// One mission, the organization's missions, a request's portions, and what changes them.

export function useMission(missionId: string) {
  return useQuery({ queryKey: queryKeys.mission.detail(missionId), queryFn: () => missionApi.getMission(missionId), retry: false });
}

export function useOrganizationMissions(orgId: string, params: ListMissionsParams) {
  return useQuery({
    queryKey: queryKeys.mission.organization(orgId, params),
    queryFn: () => missionApi.listOrganizationMissions(orgId, params),
    placeholderData: keepPreviousData,
  });
}

/** Every portion of a request, for its requester. */
export function useRequestMissions(requestId: string) {
  return useQuery({ queryKey: queryKeys.mission.request(requestId), queryFn: () => missionApi.listRequestMissions(requestId) });
}

/** The organization's active members, to offer a mission to. One page of 100. Same cache entry as the Members page. */
export function useVolunteerCandidates(orgId: string, enabled: boolean) {
  const params = { page: 1, pageSize: 100 };
  return useQuery({
    queryKey: queryKeys.membership.list(orgId, params),
    queryFn: () => membershipApi.listMembers(orgId, params),
    select: (data) => data.items.filter((m) => m.status === "ACTIVE" && m.volunteerEnabled),
    enabled,
  });
}

// Completing or cancelling changes the item's progress (request pages), the event's stock and the volunteers' lists.
const refreshOutcome = (client: QueryClient) =>
  Promise.all(
    [queryKeys.mission.all, queryKeys.volunteer.all, queryKeys.request.all, queryKeys.event.all].map((queryKey) => client.invalidateQueries({ queryKey })),
  );

export function useOfferVolunteer(orgId: string, missionId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: OfferVolunteerBody) => missionApi.offerVolunteer(orgId, missionId, body),
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: queryKeys.mission.all }), client.invalidateQueries({ queryKey: queryKeys.volunteer.all })]),
  });
}

export function useCompleteMission(missionId: string) {
  const client = useQueryClient();
  return useMutation({ mutationFn: (files: File[]) => missionApi.completeMission(missionId, files), onSettled: () => refreshOutcome(client) });
}

export function useCancelMission(missionId: string) {
  const client = useQueryClient();
  return useMutation({ mutationFn: (body: CancelMissionBody) => missionApi.cancelMission(missionId, body), onSettled: () => refreshOutcome(client) });
}
