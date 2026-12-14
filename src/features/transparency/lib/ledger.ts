import type {
  MoneyTrailEntry,
  MoneyTrailParty,
  PublicLedgerItem,
} from "@/lib/api";
import { displayUnit, formatAmount } from "@/lib/token-amount";
import { formatQuantity } from "@/lib/quantity";

// The public record shown on /transparency: the money trail (S7: confirmed donations and recipients'
// cash-outs, each with its Sepolia transaction) and the aid movements of the public activity ledger (accepted stock
// and completed missions). Only the public projection: organizations by name, a member never named, donors never shown.

export type LedgerKind =
  "DONATION" | "CASH_OUT" | "ASSIGNMENT_ACCEPTED" | "MISSION_COMPLETED";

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
  /** The activity-log record anyone can check against the blockchain; cash-outs have none. */
  activityId: string | null;
  /** When that record was written to the blockchain (its batch); null while waiting; undefined when unknown. */
  anchor: { batchNumber: number; anchoredAt: string } | null | undefined;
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

export const isMoney = (entry: LedgerEntry) =>
  entry.kind === "DONATION" || entry.kind === "CASH_OUT";

const party = (p: MoneyTrailParty): LedgerParty =>
  p.type === "ORGANIZATION"
    ? { kind: "ORGANIZATION", id: p.organization.id, name: p.organization.name }
    : { kind: "MEMBER" };

const CASH_OUT_STATUS: Record<string, LedgerEntry["status"]> = {
  PENDING: { label: "Payout pending", tone: "pending" },
  CONFIRMED: { label: "Paid out", tone: "done" },
  FAILED: { label: "Payout failed", tone: "failed" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export type AnchorOf = Map<string, LedgerEntry["anchor"]>;

export function fromMoneyTrail(
  entry: MoneyTrailEntry,
  anchors: AnchorOf = new Map(),
): LedgerEntry {
  if (entry.kind === "DONATION") {
    return {
      key: `DONATION:${entry.id}`,
      activityId: entry.activityId,
      anchor: entry.activityId ? anchors.get(entry.activityId) : null,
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
    activityId: null,
    anchor: null,
    kind: "CASH_OUT",
    occurredAt: entry.at,
    status: CASH_OUT_STATUS[entry.status] ?? CASH_OUT_STATUS.PENDING,
    txHash: entry.depositTxHash,
    event: null,
    amount: entry.tokenAmount,
    fiat: entry.fiatAmount
      ? `${entry.fiatCurrency} ${formatAmount(entry.fiatAmount)}`
      : null,
    item: null,
    from: party(entry.sender),
    to: { kind: "PAYOUT" },
  };
}

/** An organization whose name the record doesn't carry (older seeded records); never in the party filter. */
const UNNAMED: LedgerParty = {
  kind: "ORGANIZATION",
  id: "",
  name: "An organization",
};

/**
 * An aid movement, or null for what the money trail already shows (donations). A record missing its organization or
 * event is still listed, since anyone may check it; without an event it stays out of the Flow.
 */
export function fromActivity(item: PublicLedgerItem): LedgerEntry | null {
  if (item.action === "DONATION_CONFIRMED") return null;
  const quantity = item.quantity
    ? ` (${formatQuantity(item.quantity.value)} ${displayUnit(item.quantity.unit)})`
    : "";
  return {
    key: `${item.action}:${item.activityId}`,
    activityId: item.activityId,
    anchor: item.anchor,
    kind: item.action,
    occurredAt: item.occurredAt,
    status: {
      label: item.action === "MISSION_COMPLETED" ? "Completed" : "Accepted",
      tone: "done",
    },
    txHash: null,
    event: item.event,
    amount: null,
    fiat: null,
    item: item.itemDescription ? `${item.itemDescription}${quantity}` : null,
    from: item.organization
      ? {
          kind: "ORGANIZATION",
          id: item.organization.id,
          name: item.organization.name,
        }
      : UNNAMED,
    to: item.event
      ? { kind: "EVENT", id: item.event.id, name: item.event.title }
      : { kind: "PAYOUT" },
  };
}

/**
 * Both sources as one list, newest first. Donation records from the public ledger aren't listed twice: they only lend
 * each money-trail donation its blockchain state, matched by activity id.
 */
export function mergeLedger(
  trail: MoneyTrailEntry[],
  activity: PublicLedgerItem[],
): LedgerEntry[] {
  const anchors: AnchorOf = new Map(
    activity
      .filter((i) => i.action === "DONATION_CONFIRMED")
      .map((i) => [i.activityId, i.anchor]),
  );
  const aid = activity
    .map(fromActivity)
    .filter((e): e is LedgerEntry => e !== null);
  return [...trail.map((t) => fromMoneyTrail(t, anchors)), ...aid].sort(
    (a, b) =>
      b.occurredAt.localeCompare(a.occurredAt) || b.key.localeCompare(a.key),
  );
}

const DAY = 86_400_000;

/** Totals for each of the last seven days (today last), from the entries loaded. */
export function summarize(entries: LedgerEntry[], now: number): LedgerSummary {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const first = start.getTime() - 6 * DAY;
  const empty = () => Array.from({ length: 7 }, () => 0);
  const summary = {
    donatedByDay: empty(),
    aidByDay: empty(),
    cashedOutByDay: empty(),
  };
  for (const e of entries) {
    const day = Math.floor((Date.parse(e.occurredAt) - first) / DAY);
    if (day < 0 || day > 6) continue;
    if (e.kind === "DONATION") summary.donatedByDay[day] += Number(e.amount);
    else if (e.kind === "CASH_OUT")
      summary.cashedOutByDay[day] += Number(e.amount);
    else summary.aidByDay[day] += 1;
  }
  return summary;
}

/** The organizations an entry names, for the ledger's party filter. */
export const organizationsOf = (e: LedgerEntry) =>
  [e.from, e.to].flatMap((p) =>
    p.kind === "ORGANIZATION" && p.id ? [p.name] : [],
  );
