"use client";

import {
  eventApi,
  eventAssignmentApi,
  inventoryApi,
  missionApi,
  queryKeys,
  requestApi,
  walletApi,
} from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

// The dashboard's own small reads, on the same cache keys (and page sizes) as the pages they preview, so opening
// one of those pages afterwards costs no second request.

export function useDashboardParticipations(orgId: string) {
  const params = { pageSize: 100 };
  return useQuery({
    queryKey: queryKeys.event.participations(orgId, params),
    queryFn: () => eventApi.listParticipations(orgId, params),
  });
}

export function useDashboardRequests(orgId: string) {
  const params = { page: 1, pageSize: 100 };
  return useQuery({
    queryKey: queryKeys.request.organization(orgId, params),
    queryFn: () => requestApi.listOrganizationRequests(orgId, params),
  });
}

export function useDashboardMissions(orgId: string) {
  const params = { pageSize: 100 };
  return useQuery({
    queryKey: queryKeys.mission.organization(orgId, params),
    queryFn: () => missionApi.listOrganizationMissions(orgId, params),
  });
}

export function useDashboardProposals(orgId: string) {
  const params = { status: "PROPOSED" as const, pageSize: 100 };
  return useQuery({
    queryKey: queryKeys.eventAssignment.owner(orgId, params),
    queryFn: () => eventAssignmentApi.listOwnerAssignments(orgId, params),
  });
}

export function useDashboardInventory(orgId: string) {
  return useQuery({
    queryKey: queryKeys.inventory.list(orgId),
    queryFn: () => inventoryApi.listInventory(orgId),
  });
}

/** Not every role may read the wallet; a refusal just leaves its tile out. */
export function useDashboardWallet(orgId: string) {
  return useQuery({
    queryKey: queryKeys.wallet.organization(orgId),
    queryFn: () => walletApi.getOrganizationWallet(orgId),
    retry: false,
  });
}
