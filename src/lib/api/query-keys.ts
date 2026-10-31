import type { ListAccountsParams } from "./modules/admin/types";

// Invalidate a group by its `all` key, e.g. queryKeys.admin.all after a suspension.
export const queryKeys = {
  system: {
    all: ["system"] as const,
    health: () => [...queryKeys.system.all, "health"] as const,
  },
  auth: {
    all: ["auth"] as const,
    me: () => [...queryKeys.auth.all, "me"] as const,
  },
  admin: {
    all: ["admin"] as const,
    accounts: (params: ListAccountsParams = {}) => [...queryKeys.admin.all, "accounts", params] as const,
    counts: () => [...queryKeys.admin.all, "counts"] as const,
  },
};
