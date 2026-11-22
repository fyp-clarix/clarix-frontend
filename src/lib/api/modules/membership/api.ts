import { api } from "../../client";
import { unwrap } from "../../errors";
import type { AddMemberBody, ListMembersParams, Member, MemberList, UpdateMemberBody } from "./types";

// MembershipController (/organizations/{orgId}/members). Every call needs an active membership of orgId;
// a non-member or the wrong role gets ApiError 403.

// Any active member. Without a status, ACTIVE members only.
export async function listMembers(orgId: string, { status, page = 1, pageSize = 50 }: ListMembersParams = {}): Promise<MemberList> {
  return unwrap(
    await api.GET("/api/v1/organizations/{orgId}/members", {
      params: { path: { orgId }, query: { status, limit: pageSize, offset: (page - 1) * pageSize } },
    }),
  );
}

// ORG_ADMIN only. Every refusal (no such account, not ACTIVE, already a member somewhere) is the same
// ApiError 409, on purpose, so the response can't reveal who has an account.
export async function addMember(orgId: string, body: AddMemberBody): Promise<Member> {
  return unwrap(await api.POST("/api/v1/organizations/{orgId}/members", { params: { path: { orgId } }, body }));
}

// ORG_ADMIN only. Throws ApiError 409 if it would leave the organization without an active ORG_ADMIN.
export async function updateMember(orgId: string, membershipId: string, body: UpdateMemberBody): Promise<Member> {
  return unwrap(
    await api.PATCH("/api/v1/organizations/{orgId}/members/{membershipId}", { params: { path: { orgId, membershipId } }, body }),
  );
}

// ORG_ADMIN only; the row stays as a former member. Throws ApiError 409 for the last active ORG_ADMIN.
export async function deactivateMember(orgId: string, membershipId: string): Promise<void> {
  unwrap(await api.POST("/api/v1/organizations/{orgId}/members/{membershipId}/deactivate", { params: { path: { orgId, membershipId } } }));
}
