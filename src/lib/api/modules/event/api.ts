import { api } from "../../client";
import { imageBody, type UploadedImage } from "../../upload";
import { unwrap } from "../../errors";
import type {
  AcceptInvitationBody,
  ContributeStockBody,
  CreatedEvent,
  CreateEventBody,
  EventDetail,
  EventList,
  InviteOrganizationBody,
  ListEventsParams,
  ListParticipationsParams,
  Participation,
  ParticipationList,
} from "./types";

// EventModule: AdminEventController (/admin/events), EventController (/events/{eventId}) and
// OrganizationEventController (/organizations/{orgId}/participations).

// SYSTEM_ADMIN only. A new event waits for its lead.
export async function createEvent(body: CreateEventBody): Promise<CreatedEvent> {
  return unwrap(await api.POST("/api/v1/admin/events", { body }));
}

// SYSTEM_ADMIN only: every event, newest first, with any lead invitation still waiting.
export async function listEvents({ status, page = 1, pageSize = 20 }: ListEventsParams = {}): Promise<EventList> {
  return unwrap(await api.GET("/api/v1/admin/events", { params: { query: { status, limit: pageSize, offset: (page - 1) * pageSize } } }));
}

// SYSTEM_ADMIN only. Throws ApiError 400 for an unknown or unverified organization, 409 if the event
// isn't awaiting its lead or already has a pending lead invitation.
export async function inviteLead(eventId: string, body: InviteOrganizationBody): Promise<Participation> {
  return unwrap(await api.POST("/api/v1/admin/events/{eventId}/lead-invitation", { params: { path: { eventId } }, body }));
}

// The system admin, and members of an organization invited to or taking part in the event.
// Anyone else gets ApiError 404, as if the event didn't exist.
export async function getEvent(eventId: string): Promise<EventDetail> {
  return unwrap(await api.GET("/api/v1/events/{eventId}", { params: { path: { eventId } } }));
}

// A LEAD_COORDINATOR of the event's lead organization (ApiError 403 otherwise). Throws 400 for an unknown or unverified
// organization, 409 if the event isn't active or the organization is already invited or taking part.
export async function inviteParticipant(eventId: string, body: InviteOrganizationBody): Promise<Participation> {
  return unwrap(await api.POST("/api/v1/events/{eventId}/participants", { params: { path: { eventId } }, body }));
}

// Any member: the organization's invitations and participations, each with its event.
export async function listParticipations(orgId: string, { status, page = 1, pageSize = 20 }: ListParticipationsParams = {}): Promise<ParticipationList> {
  return unwrap(
    await api.GET("/api/v1/organizations/{orgId}/participations", {
      params: { path: { orgId }, query: { status, limit: pageSize, offset: (page - 1) * pageSize } },
    }),
  );
}

// ORG_ADMIN or LEAD_COORDINATOR; a lead invitation needs a LEAD_COORDINATOR (ApiError 403).
// All or nothing: throws 400 for an inventory row that isn't the organization's, and 409 if the
// invitation was already answered, the event already has a lead or isn't active, or a row lacks the stock.
export async function acceptInvitation(orgId: string, participationId: string, body: AcceptInvitationBody): Promise<Participation> {
  return unwrap(
    await api.POST("/api/v1/organizations/{orgId}/participations/{participationId}/accept", {
      params: { path: { orgId, participationId } },
      body,
    }),
  );
}

// ORG_ADMIN or LEAD_COORDINATOR, for an event the organization already takes part in (2026-12-14). At least one row;
// all or nothing like accepting: 400 for a row that isn't the organization's, 409 if it isn't taking part, the event
// isn't active, or a row lacks the stock.
export async function contributeStock(orgId: string, participationId: string, body: ContributeStockBody): Promise<Participation> {
  return unwrap(
    await api.POST("/api/v1/organizations/{orgId}/participations/{participationId}/contributions", {
      params: { path: { orgId, participationId } },
      body,
    }),
  );
}

// ORG_ADMIN or LEAD_COORDINATOR. Throws ApiError 409 if the invitation was already answered.
export async function declineInvitation(orgId: string, participationId: string): Promise<Participation> {
  return unwrap(
    await api.POST("/api/v1/organizations/{orgId}/participations/{participationId}/decline", {
      params: { path: { orgId, participationId } },
    }),
  );
}

// SYSTEM_ADMIN only. Cropped to 16:9 by the server. 400 for a non-image, 413 above 5 MB, 404 for an unknown event.
export async function uploadCover(eventId: string, file: File): Promise<UploadedImage> {
  return unwrap(await api.PUT("/api/v1/admin/events/{eventId}/cover", { params: { path: { eventId } }, ...imageBody(file) }));
}

export async function removeCover(eventId: string): Promise<void> {
  unwrap(await api.DELETE("/api/v1/admin/events/{eventId}/cover", { params: { path: { eventId } } }));
}

// SYSTEM_ADMIN. Features or unfeatures the event on the home page hero. ApiError 409 for an event awaiting
// its lead or closed, or when five are already featured.
export async function setFeatured(eventId: string, featured: boolean): Promise<CreatedEvent> {
  return unwrap(await api.PUT("/api/v1/admin/events/{eventId}/featured", { params: { path: { eventId } }, body: { featured } }));
}
