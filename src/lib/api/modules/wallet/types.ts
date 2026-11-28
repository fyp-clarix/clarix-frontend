import type { paths } from "../../schema";
import type { Json } from "../../types";

type MyWallet = paths["/api/v1/wallets/me"]["get"];

/** A custodied Sepolia wallet: its TRNSK and ETH balances, its 20 latest donations and its 20 latest Transak orders. */
export type Wallet = Json<MyWallet["responses"][200]>;
export type WalletOwner = Wallet["owner"];
/** A donation into or out of the wallet. Only donations are token transfers; Transak's deliveries live on the order. */
export type WalletTransfer = Wallet["transfers"][number];
export type WalletTransferStatus = WalletTransfer["status"];
/** A Transak on-ramp (add funds) or off-ramp (withdraw). `depositReady` says the TRNSK can be sent to Transak now. */
export type ProviderOrder = Wallet["providerOrders"][number];
export type ProviderOrderStatus = ProviderOrder["status"];
export type ProviderOrderPurpose = ProviderOrder["purpose"];
