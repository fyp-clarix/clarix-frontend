import type { ListAccountsParams } from "./modules/account/types";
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
};
