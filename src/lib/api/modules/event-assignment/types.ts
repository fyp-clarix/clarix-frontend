import type { paths } from "../../schema";
import type { Json } from "../../types";

type Propose = paths["/api/v1/organizations/{orgId}/events/{eventId}/assignments"]["post"];
type ListForEvent = paths["/api/v1/organizations/{orgId}/events/{eventId}/assignments"]["get"];

/** A proposed portion of one organization's event stock for one request item, as both organizations see it. */
export type EventAssignment = Json<Propose["responses"][201]>;
export type EventAssignmentStatus = EventAssignment["status"];
export type EventAssignmentList = Json<ListForEvent["responses"][200]>;
export type ProposeAssignmentBody = Json<Propose["requestBody"]>;

/** Without a status, the backend lists the proposals still waiting for the owner (PROPOSED). */
export type ListEventAssignmentsParams = { status?: EventAssignmentStatus; page?: number; pageSize?: number };
