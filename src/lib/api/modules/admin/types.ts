import type { paths } from "../../schema";
import type { Json } from "../../types";

type ListAccounts = paths["/api/v1/admin/accounts"]["get"];

export type AccountStatus = NonNullable<NonNullable<ListAccounts["parameters"]["query"]>["status"]>;
export type AccountList = Json<ListAccounts["responses"][200]>;
export type AdminAccountRow = AccountList["items"][number];
export type AccountCounts = Json<paths["/api/v1/admin/accounts/counts"]["get"]["responses"][200]>;

export type ListAccountsParams = {
  search?: string;
  status?: AccountStatus;
  /** 1-based. */
  page?: number;
  /** The backend allows 1 to 100. */
  pageSize?: number;
};
