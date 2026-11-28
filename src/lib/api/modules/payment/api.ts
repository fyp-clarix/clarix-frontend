import { api } from "../../client";
import { unwrap } from "../../errors";
import type { ProviderOrder } from "../wallet/types";
import type { RampSession, StartOffRampBody, StartOnRampBody } from "./types";

// PaymentModule: WalletRampController (/wallets/me/on-ramp and off-ramp), OrganizationWalletRampController
// (/organizations/{orgId}/wallet/off-ramp) and ProviderOrderController (/provider-orders/{orderId}/deposit).
// Transak's webhook is left out of the API document on purpose and has no wrapper.

// Buy TRNSK into the signed-in account's own wallet through Transak staging. Not the system admin (ApiError 403).
export async function startOnRamp(body: StartOnRampBody): Promise<RampSession> {
  return unwrap(await api.POST("/api/v1/wallets/me/on-ramp", { body }));
}

// Sell TRNSK from the account's own wallet for a payout to its bank account. Throws 409 for more than the wallet holds.
export async function startOffRamp(body: StartOffRampBody): Promise<RampSession> {
  return unwrap(await api.POST("/api/v1/wallets/me/off-ramp", { body }));
}

// The same from the organization's wallet: an active ORG_ADMIN or LEAD_COORDINATOR (ApiError 403 otherwise).
export async function startOrganizationOffRamp(orgId: string, body: StartOffRampBody): Promise<RampSession> {
  return unwrap(await api.POST("/api/v1/organizations/{orgId}/wallet/off-ramp", { params: { path: { orgId } }, body }));
}

// Sends an off-ramp's TRNSK to Transak's deposit address, once; an on-chain transfer that can't be undone. Throws 409 if
// Transak hasn't given the address yet, or the deposit was already sent.
export async function sendDeposit(orderId: string): Promise<ProviderOrder> {
  return unwrap(await api.POST("/api/v1/provider-orders/{orderId}/deposit", { params: { path: { orderId } } }));
}
