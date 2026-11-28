import type { paths } from "../../schema";
import type { Json } from "../../types";

type Donate = paths["/api/v1/requests/{requestId}/items/{itemId}/donations"]["post"];
type ListMine = paths["/api/v1/donations/mine"]["get"];

/** A TRNSK transfer from the donor's wallet to a funds item's recipient wallet, on Sepolia. */
export type Donation = Json<Donate["responses"][201]>;
export type DonationStatus = Donation["status"];
/** "MEMBER" (never named) or the organization, with its name and logo. */
export type DonationRecipient = Donation["recipient"];
export type DonationList = Json<ListMine["responses"][200]>;
export type DonateBody = Json<Donate["requestBody"]>;

export type ListMyDonationsParams = { status?: DonationStatus; page?: number; pageSize?: number };
