import type { Account, PublicRequest, PublicRequestItem } from "@/lib/api";
import { minAmount, toTokenUnits } from "@/lib/token-amount";

// Convenience only: the backend refuses the system admin, the submitting member and the requesting organization's members.

/** A funds item still open in an active event takes donations. */
export const takesDonations = (item: PublicRequestItem, eventStatus: string) => item.type === "FUNDS" && item.status === "OPEN" && eventStatus === "ACTIVE";

/** The viewer is the system admin or a member of the requesting organization. (A member requester isn't named publicly.) */
export const isOwnRequest = (account: Account, request: PublicRequest) =>
  account.platformRole === "SYSTEM_ADMIN" || (request.requester.organization !== null && account.membership?.organizationId === request.requester.organization.id);

/** The most one donation may be: the smaller of the wallet's balance and what the item still needs. */
export const maxDonation = (balance: string, stillNeeded: string) => minAmount(balance, stillNeeded);

export const exceeds = (amount: string, max: string) => toTokenUnits(amount) > toTokenUnits(max);

/** Ten minutes after a donation, polling for its receipt stops. */
export const isFreshPending = (createdAt: string, now: number) => now - Date.parse(createdAt) < 10 * 60_000;
