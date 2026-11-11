import type { OrganizationType } from "@/lib/api";
import type { MembershipRole } from "./types";

export const ROLE_LABEL: Record<MembershipRole, string> = {
  ORG_ADMIN: "Org admin",
  LEAD_COORDINATOR: "Lead coordinator",
  COORDINATOR: "Coordinator",
  STAFF: "Staff",
};

export const TYPE_LABEL: Record<OrganizationType, string> = {
  NGO: "NGO",
  GOVERNMENT_AGENCY: "Government agency",
};

export const ROLE_OPTIONS = (Object.keys(ROLE_LABEL) as MembershipRole[]).map((value) => ({ value, label: ROLE_LABEL[value] }));
export const TYPE_OPTIONS = (Object.keys(TYPE_LABEL) as OrganizationType[]).map((value) => ({ value, label: TYPE_LABEL[value] }));
