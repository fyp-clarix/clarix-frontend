import {
  eventApi,
  inventoryApi,
  organizationApi,
  queryKeys,
  type AcceptInvitationBody,
  ContributeStockBody,
  type InviteOrganizationBody,
  type ListParticipationsParams,
} from "@/lib/api";
import { refreshAid } from "@/lib/refresh-aid";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/** The event as its admin and organizations see it. A 404 means it doesn't exist or isn't visible to you. */
export function useEventDetail(eventId: string) {
  return useQuery({
    queryKey: queryKeys.event.detail(eventId),
    queryFn: () => eventApi.getEvent(eventId),
  });
}

/** The organization's open invitations and participations. One page of 100 covers a simulation's events. */
export function useParticipations(
  orgId: string,
  params: ListParticipationsParams = { pageSize: 100 },
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.event.participations(orgId, params),
    queryFn: () => eventApi.listParticipations(orgId, params),
    enabled,
  });
}

/**
 * Verified organizations to invite, from the public directory: up to 100, the backend's page limit.
 * Shares the directory's cache entry for that page.
 */
export function useVerifiedOrganizations() {
  const params = { page: 1, pageSize: 100 };
  return useQuery({
    queryKey: queryKeys.organization.list(params),
    queryFn: () => organizationApi.listOrganizations(params),
    select: (data) => data.items,
  });
}

/** The organization's stock rows, to declare from. Same cache entry as the inventory pages. */
export function useOrganizationStock(orgId: string) {
  return useQuery({
    queryKey: queryKeys.inventory.list(orgId),
    queryFn: () => inventoryApi.listInventory(orgId),
    select: (data) => data.items,
  });
}

/** Declares more stock for an event the organization takes part in. Refreshes events and the inventory it came out of. */
export function useContributeStock(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      participationId,
      body,
    }: {
      participationId: string;
      body: ContributeStockBody;
    }) => eventApi.contributeStock(orgId, participationId, body),
    // New stock changes boards and what the agents can suggest, not only events and inventory.
    onSettled: () => refreshAid(queryClient),
  });
}

/** Accepts an invitation with its declared stock. Refreshes events, and the inventory the stock came out of. */
export function useAcceptInvitation(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      participationId,
      body,
    }: {
      participationId: string;
      body: AcceptInvitationBody;
    }) => eventApi.acceptInvitation(orgId, participationId, body),
    // New stock changes boards and what the agents can suggest, not only events and inventory.
    onSettled: () => refreshAid(queryClient),
  });
}

export function useDeclineInvitation(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (participationId: string) =>
      eventApi.declineInvitation(orgId, participationId),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.event.all }),
  });
}

/** A lead coordinator of the lead organization invites another verified organization. */
export function useInviteParticipant(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: InviteOrganizationBody) =>
      eventApi.inviteParticipant(eventId, body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.event.all }),
  });
}
