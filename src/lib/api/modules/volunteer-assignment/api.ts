import { api } from "../../client";
import { unwrap } from "../../errors";
import type { AnsweredOffer, ListMyVolunteerAssignmentsParams, MyVolunteerAssignmentList } from "./types";

// VolunteerAssignmentModule: VolunteerAssignmentController (/volunteer-assignments).

// The signed-in account's own offers and the missions it joined, newest first.
export async function listMyVolunteerAssignments({ status, page = 1, pageSize = 20 }: ListMyVolunteerAssignmentsParams = {}): Promise<MyVolunteerAssignmentList> {
  return unwrap(await api.GET("/api/v1/volunteer-assignments/mine", { params: { query: { status, limit: pageSize, offset: (page - 1) * pageSize } } }));
}

// Only the offered member. The first acceptance starts the mission. Throws 409 if already answered, the mission is no
// longer open, or it already has all the volunteers it needs.
export async function acceptOffer(offerId: string): Promise<AnsweredOffer> {
  return unwrap(await api.POST("/api/v1/volunteer-assignments/{offerId}/accept", { params: { path: { offerId } } }));
}

export async function declineOffer(offerId: string): Promise<AnsweredOffer> {
  return unwrap(await api.POST("/api/v1/volunteer-assignments/{offerId}/decline", { params: { path: { offerId } } }));
}
