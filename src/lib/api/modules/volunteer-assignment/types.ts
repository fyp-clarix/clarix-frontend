import type { paths } from "../../schema";
import type { Json } from "../../types";

type Mine = paths["/api/v1/volunteer-assignments/mine"]["get"];
type Accept = paths["/api/v1/volunteer-assignments/{offerId}/accept"]["post"];

export type MyVolunteerAssignmentList = Json<Mine["responses"][200]>;
/** One of the signed-in account's offers, with enough of its mission to decide. */
export type MyVolunteerAssignment = MyVolunteerAssignmentList["items"][number];
export type MyVolunteerAssignmentStatus = MyVolunteerAssignment["status"];
export type AnsweredOffer = Json<Accept["responses"][200]>;

/** Without a status, the open ones: OFFERED and ACCEPTED. */
export type ListMyVolunteerAssignmentsParams = { status?: MyVolunteerAssignmentStatus; page?: number; pageSize?: number };
