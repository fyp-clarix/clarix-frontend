import {
  agentApi,
  ApiError,
  lookupApi,
  queryKeys,
  reportApi,
  requestApi,
  type AddItemBody,
  type CreateRequestBody,
  type ListPublicAppealsParams,
  type ListPublicEventsParams,
  type ListRequestsParams,
  type UpdateItemBody,
  type UpdateRequestBody,
} from "@/lib/api";
import { refreshAid } from "@/lib/refresh-aid";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const PAGE_SIZE = 20;

/** Public events with their lead, newest first. */
export function usePublicEvents(params: ListPublicEventsParams) {
  return useQuery({
    queryKey: queryKeys.request.publicEvents(params),
    queryFn: () => requestApi.listPublicEvents(params),
    placeholderData: keepPreviousData,
  });
}

/** The home hero's events: featured ones, or the newest active ones. */
export function useFeaturedEvents() {
  return useQuery({
    queryKey: queryKeys.request.featured(),
    queryFn: requestApi.getFeaturedEvents,
  });
}

/** Places of active events, for the home map. */
export function usePublicPlaces() {
  return useQuery({
    queryKey: queryKeys.request.places(),
    queryFn: requestApi.listPublicPlaces,
  });
}

/** One public event with its organizations and every request's needs. */
export function usePublicAppeals(params: ListPublicAppealsParams) {
  return useQuery({
    queryKey: queryKeys.request.publicAppeals(params),
    queryFn: () => requestApi.listPublicAppeals(params),
    placeholderData: keepPreviousData,
  });
}

export function usePublicAppeal(appealId: string) {
  return useQuery({
    queryKey: queryKeys.request.publicAppeal(appealId),
    queryFn: () => requestApi.getPublicAppeal(appealId),
  });
}

export function useCreateAppeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateRequestBody) => requestApi.createAppeal(body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.request.all }),
  });
}

export function usePublicEvent(eventId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.request.publicEvent(eventId),
    queryFn: () => requestApi.getPublicEvent(eventId),
    enabled: enabled && !!eventId,
  });
}

const LEDGER_SIZE = 5;

/**
 * The event's newest public records (stock committed, missions completed, donations received), on the Transparency
 * page's ledger key so a live money-trail push refreshes it too. It also reads again every 20 s while on screen.
 */
export function useEventLedger(eventId: string) {
  const params = { eventId, pageSize: LEDGER_SIZE };
  return useQuery({
    queryKey: queryKeys.transparency.ledger(params),
    queryFn: () => reportApi.listPublicLedger(params),
    enabled: !!eventId,
    refetchInterval: 20_000,
  });
}

/** The event's urgency scores, for the workspace's Requests tab. Same cache entry as the agents' urgency views. */
export function useEventUrgencyScores(eventId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.urgency.event(eventId),
    queryFn: () => agentApi.getEventUrgency(eventId),
    enabled: enabled && !!eventId,
    retry: (n, e) =>
      !(e instanceof ApiError && (e.status === 403 || e.status === 404)) &&
      n < 2,
  });
}

export function useMyRequests(params: ListRequestsParams, enabled = true) {
  return useQuery({
    queryKey: queryKeys.request.mine(params),
    queryFn: () => requestApi.listMyRequests(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useOrganizationRequests(
  orgId: string,
  params: ListRequestsParams,
) {
  return useQuery({
    queryKey: queryKeys.request.organization(orgId, params),
    queryFn: () => requestApi.listOrganizationRequests(orgId, params),
    placeholderData: keepPreviousData,
  });
}

export function useRequest(requestId: string) {
  return useQuery({
    queryKey: queryKeys.request.detail(requestId),
    queryFn: () => requestApi.getRequest(requestId),
  });
}

/** Every active category, funds included. Same cache entry as the inventory pages, which filter funds out. */
export function useCategories() {
  return useQuery({
    queryKey: queryKeys.lookup.categories(),
    queryFn: lookupApi.listCategories,
    staleTime: Infinity,
    select: (data) => data.items,
  });
}

// A request or item change moves boards, urgency and suggestions too, so it refreshes all aid data.
function useRequestChanged() {
  const queryClient = useQueryClient();
  return () => refreshAid(queryClient);
}

export function useCreateRequest(eventId: string) {
  const changed = useRequestChanged();
  return useMutation({
    mutationFn: (body: CreateRequestBody) =>
      requestApi.createRequest(eventId, body),
    onSuccess: changed,
  });
}

export function useUpdateRequest(requestId: string) {
  const changed = useRequestChanged();
  return useMutation({
    mutationFn: (body: UpdateRequestBody) =>
      requestApi.updateRequest(requestId, body),
    onSettled: changed,
  });
}

export function useAddItem(requestId: string) {
  const changed = useRequestChanged();
  return useMutation({
    mutationFn: (body: AddItemBody) => requestApi.addItem(requestId, body),
    onSettled: changed,
  });
}

/** Refreshes after a 409 too: the item may have just received a contribution that locks its terms. */
export function useUpdateItem(requestId: string) {
  const changed = useRequestChanged();
  return useMutation({
    mutationFn: ({ itemId, body }: { itemId: string; body: UpdateItemBody }) =>
      requestApi.updateItem(requestId, itemId, body),
    onSettled: changed,
  });
}
