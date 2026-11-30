import {
  lookupApi,
  queryKeys,
  requestApi,
  type AddItemBody,
  type CreateRequestBody,
  type ListPublicAppealsParams,
  type ListPublicEventsParams,
  type ListRequestsParams,
  type UpdateItemBody,
  type UpdateRequestBody,
} from "@/lib/api";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const PAGE_SIZE = 20;

/** Public events with their lead, newest first. */
export function usePublicEvents(params: ListPublicEventsParams) {
  return useQuery({ queryKey: queryKeys.request.publicEvents(params), queryFn: () => requestApi.listPublicEvents(params), placeholderData: keepPreviousData });
}

/** The home hero's events: featured ones, or the newest active ones. */
export function useFeaturedEvents() {
  return useQuery({ queryKey: queryKeys.request.featured(), queryFn: requestApi.getFeaturedEvents });
}

/** Places of active events, for the home map. */
export function usePublicPlaces() {
  return useQuery({ queryKey: queryKeys.request.places(), queryFn: requestApi.listPublicPlaces });
}

/** One public event with its organizations and every request's needs. */
export function usePublicAppeals(params: ListPublicAppealsParams) {
  return useQuery({ queryKey: queryKeys.request.publicAppeals(params), queryFn: () => requestApi.listPublicAppeals(params), placeholderData: keepPreviousData });
}

export function usePublicAppeal(appealId: string) {
  return useQuery({ queryKey: queryKeys.request.publicAppeal(appealId), queryFn: () => requestApi.getPublicAppeal(appealId) });
}

export function useCreateAppeal() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (body: CreateRequestBody) => requestApi.createAppeal(body), onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.request.all }) });
}

export function usePublicEvent(eventId: string, enabled = true) {
  return useQuery({ queryKey: queryKeys.request.publicEvent(eventId), queryFn: () => requestApi.getPublicEvent(eventId), enabled: enabled && !!eventId });
}

export function useMyRequests(params: ListRequestsParams) {
  return useQuery({ queryKey: queryKeys.request.mine(params), queryFn: () => requestApi.listMyRequests(params), placeholderData: keepPreviousData });
}

export function useOrganizationRequests(orgId: string, params: ListRequestsParams) {
  return useQuery({
    queryKey: queryKeys.request.organization(orgId, params),
    queryFn: () => requestApi.listOrganizationRequests(orgId, params),
    placeholderData: keepPreviousData,
  });
}

export function useRequest(requestId: string) {
  return useQuery({ queryKey: queryKeys.request.detail(requestId), queryFn: () => requestApi.getRequest(requestId) });
}

/** Every active category, funds included. Same cache entry as the inventory pages, which filter funds out. */
export function useCategories() {
  return useQuery({ queryKey: queryKeys.lookup.categories(), queryFn: lookupApi.listCategories, staleTime: Infinity, select: (data) => data.items });
}

/** Seeded public places a request can name. */
export function useLocations() {
  return useQuery({ queryKey: queryKeys.lookup.locations(), queryFn: lookupApi.listLocations, staleTime: Infinity, select: (data) => data.items });
}

// Every change refreshes the whole request group: the managing views and the public event page.
function useRequestChanged() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.request.all });
}

export function useCreateRequest(eventId: string) {
  const changed = useRequestChanged();
  return useMutation({ mutationFn: (body: CreateRequestBody) => requestApi.createRequest(eventId, body), onSuccess: changed });
}

export function useUpdateRequest(requestId: string) {
  const changed = useRequestChanged();
  return useMutation({ mutationFn: (body: UpdateRequestBody) => requestApi.updateRequest(requestId, body), onSettled: changed });
}

export function useAddItem(requestId: string) {
  const changed = useRequestChanged();
  return useMutation({ mutationFn: (body: AddItemBody) => requestApi.addItem(requestId, body), onSettled: changed });
}

/** Refreshes after a 409 too: the item may have just received a contribution that locks its terms. */
export function useUpdateItem(requestId: string) {
  const changed = useRequestChanged();
  return useMutation({
    mutationFn: ({ itemId, body }: { itemId: string; body: UpdateItemBody }) => requestApi.updateItem(requestId, itemId, body),
    onSettled: changed,
  });
}
