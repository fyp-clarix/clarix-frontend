import { api } from "../../client";
import { unwrap } from "../../errors";
import type { AccountCounts, AccountList, ListAccountsParams } from "./types";

// AdminAccountController (/admin/accounts), SYSTEM_ADMIN only.

// The backend pages by limit and offset; this converts from page numbers.
export async function listAccounts({
  search,
  status,
  page = 1,
  pageSize = 20,
}: ListAccountsParams = {}): Promise<AccountList> {
  return unwrap(
    await api.GET("/api/v1/admin/accounts", {
      params: {
        query: {
          // The backend rejects an empty search string.
          search: search?.trim() || undefined,
          status,
          limit: pageSize,
          offset: (page - 1) * pageSize,
        },
      },
    }),
  );
}

// Throws ApiError 403 for self-suspension, 404 for an unknown account, 409 if it is not ACTIVE.
export async function suspendAccount(id: string): Promise<void> {
  unwrap(await api.POST("/api/v1/admin/accounts/{id}/suspend", { params: { path: { id } } }));
}

// Totals by status for the dashboard tiles.
export async function countAccounts(): Promise<AccountCounts> {
  return unwrap(await api.GET("/api/v1/admin/accounts/counts"));
}

// Throws ApiError 404 for an unknown account, 409 if it is not SUSPENDED.
export async function reactivateAccount(id: string): Promise<void> {
  unwrap(await api.POST("/api/v1/admin/accounts/{id}/reactivate", { params: { path: { id } } }));
}
