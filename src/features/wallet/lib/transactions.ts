import type { ProviderOrder, Wallet, WalletTransfer } from "@/lib/api";
import { toTokenUnits } from "@/lib/token-amount";

// The wallet page's one Transactions list: Transak orders and donations merged, then searched, filtered and sorted in
// the browser. The backend returns the 20 latest of each, so this covers those only.

export type TransactionKind = "add" | "withdraw" | "sent" | "received";

export type Transaction =
  | { kind: "add" | "withdraw"; id: string; at: string; order: ProviderOrder }
  | { kind: "sent" | "received"; id: string; at: string; transfer: WalletTransfer };

export type TransactionFilter = "all" | "add" | "withdraw" | "donations";
export type TransactionSort = "newest" | "oldest" | "largest";

export function toTransactions(wallet: Wallet): Transaction[] {
  return [
    ...wallet.providerOrders.map((order): Transaction => ({ kind: order.purpose === "ON_RAMP" ? "add" : "withdraw", id: order.id, at: order.createdAt, order })),
    ...wallet.transfers.map((transfer): Transaction => ({ kind: transfer.direction === "IN" ? "received" : "sent", id: transfer.id, at: transfer.createdAt, transfer })),
  ];
}

/** The TRNSK the row moves, or null for an on-ramp Transak hasn't delivered yet. */
export const tokenAmountOf = (tx: Transaction): string | null => ("order" in tx ? tx.order.tokenAmount : tx.transfer.tokenAmount);

const LABEL: Record<TransactionKind, string> = { add: "Add funds", withdraw: "Withdraw", sent: "Donation sent", received: "Donation received" };
export const titleOf = (tx: Transaction) => LABEL[tx.kind];

function matches(tx: Transaction, query: string) {
  if (!query) return true;
  const donation = "transfer" in tx ? tx.transfer.donation : null;
  const text = [titleOf(tx), tokenAmountOf(tx) ?? "", donation?.itemDescription ?? "", donation?.requestTitle ?? "", "order" in tx ? (tx.order.fiatAmount ?? "") : ""];
  return text.join(" ").toLowerCase().includes(query);
}

export function selectTransactions(all: Transaction[], { query, filter, sort }: { query: string; filter: TransactionFilter; sort: TransactionSort }) {
  const q = query.trim().toLowerCase();
  const zero = BigInt(0);
  const size = (tx: Transaction) => {
    const amount = tokenAmountOf(tx);
    return amount ? toTokenUnits(amount) : zero;
  };
  return all
    .filter((tx) => filter === "all" || (filter === "donations" ? tx.kind === "sent" || tx.kind === "received" : tx.kind === filter))
    .filter((tx) => matches(tx, q))
    .sort((a, b) => {
      if (sort === "largest") {
        const diff = size(b) - size(a);
        return diff > zero ? 1 : diff < zero ? -1 : 0;
      }
      return sort === "oldest" ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at);
    });
}

/** Ten minutes after the newest pending order or donation, polling stops: Transak or Sepolia is stuck, not slow. */
export const POLL_WINDOW_MS = 10 * 60_000;

export function hasFreshPending(wallet: Wallet, now: number) {
  const pending = [...wallet.providerOrders.filter((o) => o.status === "PENDING"), ...wallet.transfers.filter((t) => t.status === "PENDING")];
  return pending.some((p) => now - Date.parse(p.createdAt) < POLL_WINDOW_MS);
}
