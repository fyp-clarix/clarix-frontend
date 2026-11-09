// TODO(backend): replace every type in this file with the generated ones from @/lib/api (schema.d.ts).
// They are copied from the backend DTOs so the swap should not change any component.

export type OrganizationType = "NGO" | "GOVERNMENT_AGENCY";
export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED";
export type MembershipRole = "ORG_ADMIN" | "LEAD_COORDINATOR" | "COORDINATOR" | "STAFF";
export type MembershipStatus = "ACTIVE" | "INACTIVE";

export type OrgPublic = { id: string; name: string; type: OrganizationType };

export type OrgApplication = {
  id: string;
  name: string;
  type: OrganizationType;
  verificationStatus: VerificationStatus;
  verificationEvidenceRef: string | null;
  reviewReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type OrgReviewItem = OrgApplication & {
  applicant: { id: string; email: string; displayName: string };
};

export type Member = {
  id: string;
  accountId: string;
  displayName: string;
  email: string;
  role: MembershipRole;
  status: MembershipStatus;
  volunteerEnabled: boolean;
  joinedAt: string;
  endedAt: string | null;
};

export type Category = { id: string; code: string; name: string; supportedType: "GOODS" | "SERVICE" | "FUNDS"; allowedUnits: string[] };
export type Location = { id: string; name: string; publicAddress: string; latitude: number; longitude: number };

export type InventoryItem = {
  id: string;
  name: string;
  category: { id: string; code: string; name: string };
  // TODO(backend): latitude and longitude aren't on the inventory row's location yet; add them to inventoryView for the map.
  location: { id: string; name: string; publicAddress: string; latitude: number; longitude: number };
  unit: string;
  /** A decimal string with up to 3 places, e.g. "120.5". Never convert it to a number. */
  availableQuantity: string;
  // TODO(backend): needs the OrganizationInventory.lowStockThreshold column. null means no alert level.
  /** At or below this, the row counts as running low. A decimal string, like availableQuantity. */
  lowStockThreshold: string | null;
  updatedAt: string;
};
