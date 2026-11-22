import type { ListAccountsParams } from "./modules/account/types";
import type { ListEventsParams, ListParticipationsParams } from "./modules/event/types";
import type { ListInventoryParams } from "./modules/inventory/types";
import type { ListMembersParams } from "./modules/membership/types";
import type { ListApplicationsParams, ListOrganizationsParams } from "./modules/organization/types";

// Invalidate a group by its `all` key, e.g. queryKeys.account.all after a suspension.
export const queryKeys = {
  system: {
    all: ["system"] as const,
    health: () => [...queryKeys.system.all, "health"] as const,
  },
  auth: {
    all: ["auth"] as const,
    me: () => [...queryKeys.auth.all, "me"] as const,
  },
  account: {
    all: ["account"] as const,
    list: (params: ListAccountsParams = {}) => [...queryKeys.account.all, "list", params] as const,
    counts: () => [...queryKeys.account.all, "counts"] as const,
  },
  organization: {
    all: ["organization"] as const,
    list: (params: ListOrganizationsParams = {}) => [...queryKeys.organization.all, "list", params] as const,
    mine: () => [...queryKeys.organization.all, "mine"] as const,
    applications: (params: ListApplicationsParams = {}) => [...queryKeys.organization.all, "applications", params] as const,
  },
  // Scoped by organization, so one organization's cached data never shows in another's workspace.
  membership: {
    all: (orgId: string) => ["membership", orgId] as const,
    list: (orgId: string, params: ListMembersParams = {}) => [...queryKeys.membership.all(orgId), "list", params] as const,
  },
  inventory: {
    all: (orgId: string) => ["inventory", orgId] as const,
    list: (orgId: string, params: ListInventoryParams = {}) => [...queryKeys.inventory.all(orgId), "list", params] as const,
  },
  // One group, so accepting or declining refreshes the admin list, the event pages and the invitations together.
  event: {
    all: ["event"] as const,
    list: (params: ListEventsParams = {}) => [...queryKeys.event.all, "list", params] as const,
    detail: (eventId: string) => [...queryKeys.event.all, "detail", eventId] as const,
    participations: (orgId: string, params: ListParticipationsParams = {}) => [...queryKeys.event.all, "participations", orgId, params] as const,
  },
  // Seeded reference data that doesn't change while the app runs.
  lookup: {
    all: ["lookup"] as const,
    categories: () => [...queryKeys.lookup.all, "categories"] as const,
    locations: () => [...queryKeys.lookup.all, "locations"] as const,
  },
};
