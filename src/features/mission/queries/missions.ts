import {
  inventoryApi,
  lookupApi,
  membershipApi,
  missionApi,
  queryKeys,
  requestApi,
  type CancelMissionBody,
  type ListMissionsParams,
  type OfferVolunteerBody,
} from "@/lib/api";
import { refreshAid } from "@/lib/refresh-aid";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

// One mission, the organization's missions, a request's portions, and what changes them.

export function useMission(missionId: string) {
  return useQuery({
    queryKey: queryKeys.mission.detail(missionId),
    queryFn: () => missionApi.getMission(missionId),
    retry: false,
  });
}

export function useOrganizationMissions(
  orgId: string,
  params: ListMissionsParams,
) {
  return useQuery({
    queryKey: queryKeys.mission.organization(orgId, params),
    queryFn: () => missionApi.listOrganizationMissions(orgId, params),
    placeholderData: keepPreviousData,
  });
}

/** The request item's portions for the mission page; refreshed with the mission (same "mission" key group). */
export function useItemPortions(missionId: string) {
  return useQuery({
    queryKey: queryKeys.mission.portions(missionId),
    queryFn: () => missionApi.getItemPortions(missionId),
  });
}

/** Every portion of a request, for its requester. */
export function useRequestMissions(requestId: string) {
  return useQuery({
    queryKey: queryKeys.mission.request(requestId),
    queryFn: () => missionApi.listRequestMissions(requestId),
  });
}

/** The organization's active members, to offer a mission to. One page of 100. Same cache entry as the Members page. */
export function useVolunteerCandidates(orgId: string, enabled: boolean) {
  const params = { page: 1, pageSize: 100 };
  return useQuery({
    queryKey: queryKeys.membership.list(orgId, params),
    queryFn: () => membershipApi.listMembers(orgId, params),
    select: (data) =>
      data.items.filter((m) => m.status === "ACTIVE" && m.volunteerEnabled),
    enabled,
  });
}

// Completing or cancelling changes the item's progress, the event's stock, boards, suggestions and reports.
const refreshOutcome = (client: QueryClient) => refreshAid(client);

export function useOfferVolunteer(orgId: string, missionId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: OfferVolunteerBody) =>
      missionApi.offerVolunteer(orgId, missionId, body),
    // An offer can settle a volunteer suggestion for the mission.
    onSettled: () => refreshAid(client),
  });
}

export function useCompleteMission(missionId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (files: File[]) => missionApi.completeMission(missionId, files),
    onSettled: () => refreshOutcome(client),
  });
}

export function useCancelMission(missionId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CancelMissionBody) =>
      missionApi.cancelMission(missionId, body),
    onSettled: () => refreshOutcome(client),
  });
}

// The organization's stock sites and every public place, for the missions map. Same keys as the inventory pages,
// so the cache is shared; read here directly because features don't import each other's hooks.
export function useStockRows(orgId: string) {
  return useQuery({
    queryKey: queryKeys.inventory.list(orgId),
    queryFn: () => inventoryApi.listInventory(orgId),
  });
}

export function usePlaces() {
  return useQuery({
    queryKey: queryKeys.lookup.locations(),
    queryFn: lookupApi.listLocations,
    staleTime: Infinity,
    select: (data) => data.items,
  });
}

/** The organization's own sites, where its stock is held (same key as the inventory pages). */
export function useOrgSites(orgId: string) {
  return useQuery({
    queryKey: queryKeys.inventory.sites(orgId),
    queryFn: () => inventoryApi.listSites(orgId),
    select: (data) => data.items,
  });
}

// The event's public view (shared cache with the event page): the mission page reads its request item's progress.
export function usePublicEventForMission(eventId: string) {
  return useQuery({
    queryKey: queryKeys.request.publicEvent(eventId),
    queryFn: () => requestApi.getPublicEvent(eventId),
    enabled: !!eventId,
  });
}
