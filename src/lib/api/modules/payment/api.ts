import { api } from "../../client";
import { unwrap } from "../../errors";
import type { ProviderOrder } from "../wallet/types";
import type { RampSession, StartOffRampBody, StartOnRampBody } from "./types";

// PaymentModule: WalletRampController (/wallets/me/on-ramp and off-ramp), OrganizationWalletRampController
// (/organizations/{orgId}/wallet/off-ramp) and ProviderOrderController (/provider-orders/{orderId}). Transak's webhook is left out of the API document on purpose and has no
// wrapper. An off-ramp's TRNSK deposit to Transak is sent by the backend once Transak asks for it (2026-11-30).

// Buy TRNSK into the signed-in account's own wallet through Transak staging. Not the system admin (ApiError 403).
export async function startOnRamp(body: StartOnRampBody): Promise<RampSession> {
  return unwrap(await api.POST("/api/v1/wallets/me/on-ramp", { body }));
}

// Sell TRNSK from the account's own wallet for a payout to its bank account; confirming it authorises the backend to
// send that TRNSK to Transak once Transak asks for it. Throws 409 for more than the wallet holds.
export async function startOffRamp(body: StartOffRampBody): Promise<RampSession> {
  return unwrap(await api.POST("/api/v1/wallets/me/off-ramp", { body }));
}

// The same from the organization's wallet: an active ORG_ADMIN or LEAD_COORDINATOR (ApiError 403 otherwise).
export async function startOrganizationOffRamp(orgId: string, body: StartOffRampBody): Promise<RampSession> {
  return unwrap(await api.POST("/api/v1/organizations/{orgId}/wallet/off-ramp", { params: { path: { orgId } }, body }));
}

// One order of the signed-in account, or of an organization wallet it may move; followed after starting a top-up or a
// withdrawal until it settles (the wallet itself lists only completed ones). ApiError 404 for anyone else's.
export async function getProviderOrder(orderId: string): Promise<ProviderOrder> {
  return unwrap(await api.GET("/api/v1/provider-orders/{orderId}", { params: { path: { orderId } } }));
}
