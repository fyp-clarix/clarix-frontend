import { api } from "../../client";
import { unwrap } from "../../errors";
import type { EventAssignment, EventAssignmentList, ListEventAssignmentsParams, ProposeAssignmentBody } from "./types";

// EventAssignmentModule: EventAssignmentController (/organizations/{orgId}/events/{eventId}/assignments, the lead's side)
// and OwnerEventAssignmentController (/organizations/{orgId}/event-assignments, the stock owner's side).

const page = ({ status, page = 1, pageSize = 20 }: ListEventAssignmentsParams) => ({ status, limit: pageSize, offset: (page - 1) * pageSize });

// A LEAD_COORDINATOR of the event's lead organization (ApiError 403 otherwise). Throws 400 for stock or an item that
// doesn't match, and 409 for more than the item still needs or the stock has left, or an event that isn't active.
export async function proposeAssignment(orgId: string, eventId: string, body: ProposeAssignmentBody): Promise<EventAssignment> {
  return unwrap(await api.POST("/api/v1/organizations/{orgId}/events/{eventId}/assignments", { params: { path: { orgId, eventId } }, body }));
}

// Members of the lead organization: the event's proposals, newest first.
export async function listEventAssignments(orgId: string, eventId: string, params: ListEventAssignmentsParams = {}): Promise<EventAssignmentList> {
  return unwrap(await api.GET("/api/v1/organizations/{orgId}/events/{eventId}/assignments", { params: { path: { orgId, eventId }, query: page(params) } }));
}

// A LEAD_COORDINATOR of the lead. Throws 409 once the owner has decided.
export async function withdrawAssignment(orgId: string, eventId: string, assignmentId: string): Promise<EventAssignment> {
  return unwrap(
    await api.POST("/api/v1/organizations/{orgId}/events/{eventId}/assignments/{assignmentId}/withdraw", { params: { path: { orgId, eventId, assignmentId } } }),
  );
}

// Any member of the stock owner: proposals of its stock across events.
export async function listOwnerAssignments(orgId: string, params: ListEventAssignmentsParams = {}): Promise<EventAssignmentList> {
  return unwrap(await api.GET("/api/v1/organizations/{orgId}/event-assignments", { params: { path: { orgId }, query: page(params) } }));
}

// A LEAD_COORDINATOR or COORDINATOR of the owner. Takes the stock and creates the commitment and its mission.
// Throws 409 if already decided or withdrawn, or the item or stock no longer has enough.
export async function acceptAssignment(orgId: string, assignmentId: string): Promise<EventAssignment> {
  return unwrap(await api.POST("/api/v1/organizations/{orgId}/event-assignments/{assignmentId}/accept", { params: { path: { orgId, assignmentId } } }));
}

export async function rejectAssignment(orgId: string, assignmentId: string): Promise<EventAssignment> {
  return unwrap(await api.POST("/api/v1/organizations/{orgId}/event-assignments/{assignmentId}/reject", { params: { path: { orgId, assignmentId } } }));
}
