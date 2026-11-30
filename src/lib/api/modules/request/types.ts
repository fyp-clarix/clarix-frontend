import type { paths } from "../../schema";
import type { Json } from "../../types";

type CreateRequest = paths["/api/v1/events/{eventId}/requests"]["post"];
type ListMine = paths["/api/v1/requests/mine"]["get"];
type UpdateRequest = paths["/api/v1/requests/{requestId}"]["patch"];
type AddItem = paths["/api/v1/requests/{requestId}/items"]["post"];
type UpdateItem = paths["/api/v1/requests/{requestId}/items/{itemId}"]["patch"];
type ListPublicEvents = paths["/api/v1/public/events"]["get"];
type PublicEvent = paths["/api/v1/public/events/{eventId}"]["get"];
type FeaturedEventsOp = paths["/api/v1/public/events/featured"]["get"];
type PublicPlacesOp = paths["/api/v1/public/events/places"]["get"];
type ListAppealsOp = paths["/api/v1/public/appeals"]["get"];
type AppealOp = paths["/api/v1/public/appeals/{appealId}"]["get"];

/** The managing view of a request: for its requester, the requesting organization's members and the admin. */
export type AidRequest = Json<CreateRequest["responses"][201]>;
export type AidRequestStatus = AidRequest["status"];
export type RequestItem = AidRequest["items"][number];
export type ItemType = RequestItem["type"];
export type RequestItemStatus = RequestItem["status"];
/** Completed, committed (reserved, not delivered) and still available, as exact decimal strings. */
export type ItemProgress = RequestItem["progress"];
export type Requester = AidRequest["requester"];
export type RequestLocation = AidRequest["location"];
export type RequestList = Json<ListMine["responses"][200]>;

export type CreateRequestBody = Json<CreateRequest["requestBody"]>;
export type RequestItemBody = CreateRequestBody["items"][number];
export type UpdateRequestBody = Json<UpdateRequest["requestBody"]>;
export type AddItemBody = Json<AddItem["requestBody"]>;
export type UpdateItemBody = Json<UpdateItem["requestBody"]>;

export type PublicEventList = Json<ListPublicEvents["responses"][200]>;
export type PublicEventSummary = PublicEventList["items"][number];
/** The signed-out view: no submitter, wallet or editing state. */
export type PublicEventDetail = Json<PublicEvent["responses"][200]>;
export type PublicRequest = PublicEventDetail["requests"][number];
export type PublicRequestItem = PublicRequest["items"][number];

export type ListRequestsParams = {
  eventId?: string;
  /** 1-based. */
  page?: number;
  /** The backend allows 1 to 100. */
  pageSize?: number;
};

export type ListPublicEventsParams = {
  page?: number;
  pageSize?: number;
  /** Any public status; omitted: all of them. */
  status?: PublicEventStatus;
  /** Category codes; an event matches when one of its open items needs any of them. */
  categories?: string[];
  /** Matches the event title or its lead organization's name. */
  q?: string;
};

/** Item counts, never quantities: met, with something committed or completed, and with nothing yet. */
export type EventItemCounts = PublicEventSummary["itemCounts"];
export type PublicEventStatus = keyof PublicEventList["statusCounts"];
/** The home hero: featured events, or the newest active ones when none are featured. */
export type FeaturedEvents = Json<FeaturedEventsOp["responses"][200]>;
/** One place in one active event, for the home map. */
export type PublicPlace = Json<PublicPlacesOp["responses"][200]>["items"][number];

/** Appeals (2026-12-01): funds-only requests outside any event. `funding` sums the items, all in one unit. */
export type PublicAppealList = Json<ListAppealsOp["responses"][200]>;
export type PublicAppeal = Json<AppealOp["responses"][200]>;
export type AppealSort = NonNullable<NonNullable<ListAppealsOp["parameters"]["query"]>["sort"]>;

export type ListPublicAppealsParams = {
  page?: number;
  pageSize?: number;
  status?: AidRequestStatus;
  sort?: AppealSort;
  /** Matches the appeal title or the requesting organization's name. */
  q?: string;
};
