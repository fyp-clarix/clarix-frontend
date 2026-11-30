import type { MoneyTrailEntry, MoneyTrailParty, PublicLedgerItem } from "@/lib/api";
import { formatAmount } from "@/lib/token-amount";
import { formatQuantity } from "@/lib/quantity";

// The public record shown in the home Transparency section: the money trail (S7: confirmed donations and recipients'
// cash-outs, each with its Sepolia transaction) and the aid movements of the public activity ledger (accepted stock
// and completed missions). Only the public projection: organizations by name, a member never named, donors never shown.

export type LedgerKind = "DONATION" | "CASH_OUT" | "ASSIGNMENT_ACCEPTED" | "MISSION_COMPLETED";

export type LedgerParty =
  | { kind: "DONORS" }
  | { kind: "MEMBER" }
  | { kind: "ORGANIZATION"; id: string; name: string }
  | { kind: "EVENT"; id: string; name: string }
  | { kind: "PAYOUT" };

export type LedgerTone = "done" | "pending" | "failed" | "neutral";

export type LedgerEntry = {
  /** Unique across both sources: the kind and the record's id. */
  key: string;
  kind: LedgerKind;
  occurredAt: string;
  status: { label: string; tone: LedgerTone };
  /** The donation's transfer, or the cash-out's deposit to Transak. Aid movements have none. */
  txHash: string | null;
  /** Null for a cash-out: a wallet holds money from every event it took part in. */
  event: { id: string; title: string } | null;
  /** Token amount (shown as USDC), an exact decimal string; money only. */
  amount: string | null;
  /** The payout the provider reports, e.g. "MYR 123.40"; cash-outs only. */
  fiat: string | null;
  /** What moved, e.g. "Bottled water (120 bottle)"; aid movements only. */
  item: string | null;
  from: LedgerParty;
  to: LedgerParty;
};

export type LedgerSummary = {
  /** Token amount on each of the last seven days, oldest first. */
  donatedByDay: number[];
  aidByDay: number[];
  cashedOutByDay: number[];
};

export const isMoney = (entry: LedgerEntry) => entry.kind === "DONATION" || entry.kind === "CASH_OUT";

const party = (p: MoneyTrailParty): LedgerParty => (p.type === "ORGANIZATION" ? { kind: "ORGANIZATION", id: p.organization.id, name: p.organization.name } : { kind: "MEMBER" });

const CASH_OUT_STATUS: Record<string, LedgerEntry["status"]> = {
  PENDING: { label: "Payout pending", tone: "pending" },
  CONFIRMED: { label: "Paid out", tone: "done" },
  FAILED: { label: "Payout failed", tone: "failed" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export function fromMoneyTrail(entry: MoneyTrailEntry): LedgerEntry {
  if (entry.kind === "DONATION") {
    return {
      key: `DONATION:${entry.id}`,
      kind: "DONATION",
      occurredAt: entry.at,
      status: { label: "Confirmed", tone: "done" },
      txHash: entry.chainTxHash,
      event: entry.event,
      amount: entry.tokenAmount,
      fiat: null,
      item: entry.item.description,
      from: { kind: "DONORS" },
      to: party(entry.recipient),
    };
  }
  return {
    key: `CASH_OUT:${entry.id}`,
    kind: "CASH_OUT",
    occurredAt: entry.at,
    status: CASH_OUT_STATUS[entry.status] ?? CASH_OUT_STATUS.PENDING,
    txHash: entry.depositTxHash,
    event: null,
    amount: entry.tokenAmount,
    fiat: entry.fiatAmount ? `${entry.fiatCurrency} ${formatAmount(entry.fiatAmount)}` : null,
    item: null,
    from: party(entry.sender),
    to: { kind: "PAYOUT" },
  };
}

/** An aid movement, or null for what the money trail already shows (donations) or a record without its parties. */
export function fromActivity(item: PublicLedgerItem): LedgerEntry | null {
  if (item.action === "DONATION_CONFIRMED" || !item.organization || !item.event) return null;
  const quantity = item.quantity ? ` (${formatQuantity(item.quantity.value)} ${item.quantity.unit})` : "";
  return {
    key: `${item.action}:${item.activityId}`,
    kind: item.action,
    occurredAt: item.occurredAt,
    status: { label: "Recorded", tone: "neutral" },
    txHash: null,
    event: item.event,
    amount: null,
    fiat: null,
    item: item.itemDescription ? `${item.itemDescription}${quantity}` : null,
    from: { kind: "ORGANIZATION", id: item.organization.id, name: item.organization.name },
    to: { kind: "EVENT", id: item.event.id, name: item.event.title },
  };
}

/** Both sources as one list, newest first. */
export function mergeLedger(trail: MoneyTrailEntry[], activity: PublicLedgerItem[]): LedgerEntry[] {
  const aid = activity.map(fromActivity).filter((e): e is LedgerEntry => e !== null);
  return [...trail.map(fromMoneyTrail), ...aid].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.key.localeCompare(a.key));
}

const DAY = 86_400_000;

/** Totals for each of the last seven days (today last), from the entries loaded. */
export function summarize(entries: LedgerEntry[], now: number): LedgerSummary {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const first = start.getTime() - 6 * DAY;
  const empty = () => Array.from({ length: 7 }, () => 0);
  const summary = { donatedByDay: empty(), aidByDay: empty(), cashedOutByDay: empty() };
  for (const e of entries) {
    const day = Math.floor((Date.parse(e.occurredAt) - first) / DAY);
    if (day < 0 || day > 6) continue;
    if (e.kind === "DONATION") summary.donatedByDay[day] += Number(e.amount);
    else if (e.kind === "CASH_OUT") summary.cashedOutByDay[day] += Number(e.amount);
    else summary.aidByDay[day] += 1;
  }
  return summary;
}

/** The organizations an entry names, for the ledger's party filter. */
export const organizationsOf = (e: LedgerEntry) => [e.from, e.to].flatMap((p) => (p.kind === "ORGANIZATION" ? [p.name] : []));
