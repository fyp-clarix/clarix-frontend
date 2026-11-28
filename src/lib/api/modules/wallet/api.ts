import { api } from "../../client";
import { unwrap } from "../../errors";
import type { Wallet } from "./types";

// WalletModule: WalletController (/wallets/me) and OrganizationWalletController (/organizations/{orgId}/wallet).

// Any signed-in account except the system admin. Throws ApiError 503 if Sepolia can't be reached for the balances.
export async function getMyWallet(): Promise<Wallet> {
  return unwrap(await api.GET("/api/v1/wallets/me"));
}

// An active ORG_ADMIN or LEAD_COORDINATOR of the organization (ApiError 403 otherwise).
export async function getOrganizationWallet(orgId: string): Promise<Wallet> {
  return unwrap(await api.GET("/api/v1/organizations/{orgId}/wallet", { params: { path: { orgId } } }));
}
