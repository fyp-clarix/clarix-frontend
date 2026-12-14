import type { paths } from "../../schema";
import type { Json } from "../../types";

type ListEvents = paths["/api/v1/admin/events"]["get"];
type CreateEvent = paths["/api/v1/admin/events"]["post"];
type EventDetailOp = paths["/api/v1/events/{eventId}"]["get"];
type InviteParticipant = paths["/api/v1/events/{eventId}/participants"]["post"];
type ListParticipations = paths["/api/v1/organizations/{orgId}/participations"]["get"];
type Accept = paths["/api/v1/organizations/{orgId}/participations/{participationId}/accept"]["post"];
type Contribute = paths["/api/v1/organizations/{orgId}/participations/{participationId}/contributions"]["post"];

export type EventList = Json<ListEvents["responses"][200]>;
/** An admin list row: the event and the organization whose lead invitation is waiting, or null. */
export type EventSummary = EventList["items"][number];
export type CreateEventBody = Json<CreateEvent["requestBody"]>;
export type CreatedEvent = Json<CreateEvent["responses"][201]>;
export type EventStatus = CreatedEvent["status"];

export type EventDetail = Json<EventDetailOp["responses"][200]>;
export type EventParticipation = EventDetail["participations"][number];
/** Owner-labelled event stock: which inventory row it came from and how much is still unassigned. */
export type StockContribution = EventParticipation["contributions"][number];
export type Participation = Json<InviteParticipant["responses"][201]>;
export type ParticipationRole = Participation["role"];
export type ParticipationStatus = Participation["status"];
export type InviteOrganizationBody = Json<InviteParticipant["requestBody"]>;

export type ParticipationList = Json<ListParticipations["responses"][200]>;
export type OrganizationParticipation = ParticipationList["items"][number];
export type AcceptInvitationBody = Json<Accept["requestBody"]>;
export type ContributeStockBody = Json<Contribute["requestBody"]>;

export type ListEventsParams = {
  /** Omitted: every event. */
  status?: EventStatus;
  /** 1-based. */
  page?: number;
  /** The backend allows 1 to 100. */
  pageSize?: number;
};

export type ListParticipationsParams = {
  /** Omitted: the open ones, PENDING and ACTIVE. */
  status?: ParticipationStatus;
  page?: number;
  pageSize?: number;
};
