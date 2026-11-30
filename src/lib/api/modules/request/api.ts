import { api } from "../../client";
import { unwrap } from "../../errors";
import type {
  AddItemBody,
  AidRequest,
  CreateRequestBody,
  ListPublicEventsParams,
  ListRequestsParams,
  FeaturedEvents,
  ListPublicAppealsParams,
  PublicAppeal,
  PublicAppealList,
  PublicEventDetail,
  PublicPlace,
  PublicEventList,
  RequestItem,
  RequestList,
  UpdateItemBody,
  UpdateRequestBody,
} from "./types";

// RequestModule: EventRequestController (/events/{eventId}/requests), RequestController (/requests),
// OrganizationRequestController (/organizations/{orgId}/requests) and PublicEventController (/public/events).

const page = ({ page = 1, pageSize = 20 }: { page?: number; pageSize?: number }) => ({ limit: pageSize, offset: (page - 1) * pageSize });

// Only in an ACTIVE event (ApiError 409 otherwise). The system admin gets 403. asOrganization needs an
// ORG_ADMIN, LEAD_COORDINATOR or COORDINATOR of an organization taking part (403 otherwise). Throws 400 for
// an unknown place or category, or a unit the category doesn't allow ("Item 2: Unit must be one of: …"),
// and 409 for an organization's funds item: organizations have no wallet until S6.
export async function createRequest(eventId: string, body: CreateRequestBody): Promise<AidRequest> {
  return unwrap(await api.POST("/api/v1/events/{eventId}/requests", { params: { path: { eventId } }, body }));
}

// The caller's own member requests, not their organization's.
export async function listMyRequests({ eventId, ...params }: ListRequestsParams = {}): Promise<RequestList> {
  return unwrap(await api.GET("/api/v1/requests/mine", { params: { query: { eventId, ...page(params) } } }));
}

// Any member of the organization.
export async function listOrganizationRequests(orgId: string, { eventId, ...params }: ListRequestsParams = {}): Promise<RequestList> {
  return unwrap(await api.GET("/api/v1/organizations/{orgId}/requests", { params: { path: { orgId }, query: { eventId, ...page(params) } } }));
}

// ApiError 404 for anyone but the requester, the requesting organization's members and the system admin.
export async function getRequest(requestId: string): Promise<AidRequest> {
  return unwrap(await api.GET("/api/v1/requests/{requestId}", { params: { path: { requestId } } }));
}

// The requester only (403 for a viewer who can't edit). Throws 409 once the event isn't active, the target
// is met, or (place) once an item has a contribution.
export async function updateRequest(requestId: string, body: UpdateRequestBody): Promise<AidRequest> {
  return unwrap(await api.PATCH("/api/v1/requests/{requestId}", { params: { path: { requestId } }, body }));
}

export async function addItem(requestId: string, body: AddItemBody): Promise<RequestItem> {
  return unwrap(await api.POST("/api/v1/requests/{requestId}/items", { params: { path: { requestId } }, body }));
}

// After a contribution (item.hasContribution) category and unit are fixed and the target may only go up:
// ApiError 409 otherwise. No edits once the target is met.
export async function updateItem(requestId: string, itemId: string, body: UpdateItemBody): Promise<RequestItem> {
  return unwrap(await api.PATCH("/api/v1/requests/{requestId}/items/{itemId}", { params: { path: { requestId, itemId } }, body }));
}

// Public, no session needed: events that have their lead.
export async function listPublicEvents({ status, categories, q, ...params }: ListPublicEventsParams = {}): Promise<PublicEventList> {
  const query = { ...page(params), status, categories: categories?.length ? categories.join(",") : undefined, q: q?.trim() || undefined };
  return unwrap(await api.GET("/api/v1/public/events", { params: { query } }));
}

// Public. Up to five featured events; with none featured, the newest active ones (source "NEWEST").
export async function getFeaturedEvents(): Promise<FeaturedEvents> {
  return unwrap(await api.GET("/api/v1/public/events/featured"));
}

// Public. One row per place in each active event, with whether something there still needs help.
export async function listPublicPlaces(): Promise<PublicPlace[]> {
  return (await unwrap(await api.GET("/api/v1/public/events/places"))).items;
}

// Public. ApiError 404 for a missing event or one still awaiting its lead.
export async function getPublicEvent(eventId: string): Promise<PublicEventDetail> {
  return unwrap(await api.GET("/api/v1/public/events/{eventId}", { params: { path: { eventId } } }));
}

// ── Appeals: funds-only requests outside any event (AppealController, PublicAppealController) ──

// Funds items only (400 otherwise). A member for themselves, or asOrganization an ORG_ADMIN, LEAD_COORDINATOR or
// COORDINATOR for the organization. Managed afterwards like any request, through /requests/{id}.
export async function createAppeal(body: CreateRequestBody): Promise<AidRequest> {
  return unwrap(await api.POST("/api/v1/appeals", { body }));
}

export async function listPublicAppeals({ status, sort, q, ...params }: ListPublicAppealsParams = {}): Promise<PublicAppealList> {
  return unwrap(await api.GET("/api/v1/public/appeals", { params: { query: { ...page(params), status, sort, q: q?.trim() || undefined } } }));
}

export async function getPublicAppeal(appealId: string): Promise<PublicAppeal> {
  return unwrap(await api.GET("/api/v1/public/appeals/{appealId}", { params: { path: { appealId } } }));
}
