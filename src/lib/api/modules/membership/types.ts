import type { paths } from "../../schema";
import type { Json } from "../../types";

type ListMembers = paths["/api/v1/organizations/{orgId}/members"]["get"];
type AddMember = paths["/api/v1/organizations/{orgId}/members"]["post"];
type UpdateMember = paths["/api/v1/organizations/{orgId}/members/{membershipId}"]["patch"];

export type MemberList = Json<ListMembers["responses"][200]>;
export type Member = MemberList["items"][number];
export type MembershipRole = Member["role"];
export type MembershipStatus = Member["status"];
export type AddMemberBody = Json<AddMember["requestBody"]>;
export type UpdateMemberBody = Json<UpdateMember["requestBody"]>;

export type ListMembersParams = {
  /** Omitted: ACTIVE members only. */
  status?: MembershipStatus;
  /** 1-based. */
  page?: number;
  /** The backend allows 1 to 100. */
  pageSize?: number;
};
