import { api } from "../../client";
import { unwrap } from "../../errors";
import { imagesBody } from "../../upload";
import type { CancelMissionBody, ListMissionsParams, Mission, MissionList, OfferedVolunteer, OfferVolunteerBody, RequestMissions, ItemPortions } from "./types";

// MissionModule: MissionController (/missions/{missionId}), OrganizationMissionController (/organizations/{orgId}/missions),
// EventMissionController (/organizations/{orgId}/events/{eventId}/missions) and RequestMissionController (/requests/{requestId}/missions).
// Proof photos need no wrapper: each completion.photos[].url is a same-origin path the browser loads with the session cookie.

const page = ({ status, page = 1, pageSize = 20 }: ListMissionsParams) => ({ status, limit: pageSize, offset: (page - 1) * pageSize });

// The requester, the contributing organization, the event's lead and the volunteers offered it. Anyone else gets ApiError 404.
export async function getMission(missionId: string): Promise<Mission> {
  return unwrap(await api.GET("/api/v1/missions/{missionId}", { params: { path: { missionId } } }));
}

/** The mission's request item split into its portions (done first, then on the way), this mission's marked. */
export async function getItemPortions(missionId: string): Promise<ItemPortions> {
  return unwrap(await api.GET("/api/v1/missions/{missionId}/item-portions", { params: { path: { missionId } } }));
}

// An accepted volunteer of a mission in progress, with 1–5 JPEG, PNG or WebP photos of up to 5 MB each. Completes the
// whole portion. Throws 400 for a bad file, 409 if the mission isn't in progress, 413 for a file that is too large.
export async function completeMission(missionId: string, files: File[]): Promise<Mission> {
  return unwrap(await api.POST("/api/v1/missions/{missionId}/completion", { params: { path: { missionId } }, ...imagesBody(files) }));
}

// The requester, the event lead's lead coordinators or the contributor's coordinators. Returns the stock to the event
// and reopens the need. Throws 409 if the portion was already completed or cancelled.
export async function cancelMission(missionId: string, body: CancelMissionBody): Promise<Mission> {
  return unwrap(await api.POST("/api/v1/missions/{missionId}/cancel", { params: { path: { missionId } }, body }));
}

// Any member: the organization's own missions as contributor, newest first.
export async function listOrganizationMissions(orgId: string, params: ListMissionsParams = {}): Promise<MissionList> {
  return unwrap(await api.GET("/api/v1/organizations/{orgId}/missions", { params: { path: { orgId }, query: page(params) } }));
}

// A coordinator of the contributing organization offers the mission to one of its active volunteers. Throws 409 if the
// mission isn't open, the member was already offered it, or it already has all the volunteers it needs.
export async function offerVolunteer(orgId: string, missionId: string, body: OfferVolunteerBody): Promise<OfferedVolunteer> {
  return unwrap(await api.POST("/api/v1/organizations/{orgId}/missions/{missionId}/volunteers", { params: { path: { orgId, missionId } }, body }));
}

// Members of the event's lead organization: every organization's missions in the event.
export async function listEventMissions(orgId: string, eventId: string, params: ListMissionsParams = {}): Promise<MissionList> {
  return unwrap(await api.GET("/api/v1/organizations/{orgId}/events/{eventId}/missions", { params: { path: { orgId, eventId }, query: page(params) } }));
}

// The requester (or their organization): every portion of the request in any state. Not paginated.
export async function listRequestMissions(requestId: string): Promise<RequestMissions> {
  return unwrap(await api.GET("/api/v1/requests/{requestId}/missions", { params: { path: { requestId } } }));
}
