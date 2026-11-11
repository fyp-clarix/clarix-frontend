import { api } from "../../client";
import { unwrap } from "../../errors";
import type {
  ApplicationList,
  ApplyBody,
  ListApplicationsParams,
  ListOrganizationsParams,
  OrganizationList,
  OrgApplication,
  ReviewBody,
} from "./types";

// OrganizationController (/organizations) and AdminOrganizationController (/admin/organizations).

// Public, no session needed: verified organizations only. Converts page numbers to limit and offset.
export async function listOrganizations({ page = 1, pageSize = 20 }: ListOrganizationsParams = {}): Promise<OrganizationList> {
  return unwrap(
    await api.GET("/api/v1/organizations", {
      params: { query: { limit: pageSize, offset: (page - 1) * pageSize } },
    }),
  );
}

// Returns the new PENDING application.
// Throws ApiError 409 if the account is already an active member or already has a PENDING application.
export async function apply(body: ApplyBody): Promise<OrgApplication> {
  return unwrap(await api.POST("/api/v1/organizations", { body }));
}

// The account's latest application, or null if it has never applied (the backend's 404).
export async function getMyApplication(): Promise<OrgApplication | null> {
  const result = await api.GET("/api/v1/organizations/applications/mine");
  if (result.response.status === 404) return null;

  return unwrap(result);
}

// SYSTEM_ADMIN only. Without a status, every application.
export async function listApplications({ status, page = 1, pageSize = 20 }: ListApplicationsParams = {}): Promise<ApplicationList> {
  return unwrap(
    await api.GET("/api/v1/admin/organizations", {
      params: { query: { status, limit: pageSize, offset: (page - 1) * pageSize } },
    }),
  );
}

// Verifies the organization and makes the applicant its ORG_ADMIN.
// Throws ApiError 404 for an unknown application, 409 if it is not PENDING or the applicant
// already belongs to another organization.
export async function approveApplication(id: string, body: ReviewBody): Promise<void> {
  unwrap(await api.POST("/api/v1/admin/organizations/{id}/approve", { params: { path: { id } }, body }));
}

// The applicant may apply again afterwards.
// Throws ApiError 404 for an unknown application, 409 if it is not PENDING.
export async function rejectApplication(id: string, body: ReviewBody): Promise<void> {
  unwrap(await api.POST("/api/v1/admin/organizations/{id}/reject", { params: { path: { id } }, body }));
}
