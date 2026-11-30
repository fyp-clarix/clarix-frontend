import type { paths } from "../../schema";
import type { Json } from "../../types";

type ListOrganizations = paths["/api/v1/organizations"]["get"];
type Apply = paths["/api/v1/organizations"]["post"];
type MyApplication = paths["/api/v1/organizations/applications/mine"]["get"];
type ListApplications = paths["/api/v1/admin/organizations"]["get"];
type Approve = paths["/api/v1/admin/organizations/{id}/approve"]["post"];

// Public directory: verified organizations only, public fields only.
export type OrganizationList = Json<ListOrganizations["responses"][200]>;
export type PublicOrganization = OrganizationList["items"][number];

// The applicant's own view of an application.
export type ApplyBody = Json<Apply["requestBody"]>;
export type OrgApplication = Json<MyApplication["responses"][200]>;
export type OrganizationType = OrgApplication["type"];
export type VerificationStatus = OrgApplication["verificationStatus"];

// SYSTEM_ADMIN review queue: an application plus who applied.
export type ApplicationList = Json<ListApplications["responses"][200]>;
export type ApplicationReviewRow = ApplicationList["items"][number];
// Approve and reject take the same body; both answer 204.
export type ReviewBody = Json<Approve["requestBody"]>;

export type ListOrganizationsParams = {
  /** 1-based. */
  page?: number;
  /** The backend allows 1 to 100. */
  pageSize?: number;
};

/** The public directory's options (2026-12-01). */
export type DirectoryParams = ListOrganizationsParams & {
  type?: OrganizationType;
  /** ACTIVE: taking part in an active event first, then by missions completed. */
  sort?: "ACTIVE" | "NAME" | "NEWEST";
  q?: string;
};

export type ListApplicationsParams = ListOrganizationsParams & {
  /** Omitted: every status. */
  status?: VerificationStatus;
};
