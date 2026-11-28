import { api } from "../../client";
import { unwrap } from "../../errors";
import type { DonateBody, Donation, DonationList, ListMyDonationsParams } from "./types";

// DonationModule: DonationController (/requests/{requestId}/items/{itemId}/donations and /donations).

// A signed-in member, not the system admin, the submitting member or a member of the requesting organization (ApiError 403).
// Waits for the Sepolia receipt (up to about a minute): CONFIRMED, FAILED, or still PENDING if it took longer.
// Throws 409 for more than the item still needs or the wallet holds, or an item that isn't open.
export async function donate(requestId: string, itemId: string, body: DonateBody): Promise<Donation> {
  return unwrap(await api.POST("/api/v1/requests/{requestId}/items/{itemId}/donations", { params: { path: { requestId, itemId } }, body }));
}

// The signed-in account's own donations, newest first.
export async function listMyDonations({ status, page = 1, pageSize = 20 }: ListMyDonationsParams = {}): Promise<DonationList> {
  return unwrap(await api.GET("/api/v1/donations/mine", { params: { query: { status, limit: pageSize, offset: (page - 1) * pageSize } } }));
}

// Only its donor (ApiError 404 otherwise). Used to follow a donation still PENDING.
export async function getMyDonation(donationId: string): Promise<Donation> {
  return unwrap(await api.GET("/api/v1/donations/{donationId}", { params: { path: { donationId } } }));
}
