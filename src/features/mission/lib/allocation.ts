import type {
  EventAssignment,
  EventDetail,
  PublicRequestItem,
  StockContribution,
} from "@/lib/api";
import { fromMilli, toMilli } from "@/lib/quantity";

// Pure helpers for the allocate step. Convenience only: the backend checks every quantity again.

const ZERO = BigInt(0);

export type OwnedStock = {
  contribution: StockContribution;
  owner: EventDetail["participations"][number]["organization"];
};

/** Every stock line declared to the event, with the organization that owns it. */
export const eventStock = (event: EventDetail): OwnedStock[] =>
  event.participations
    .filter((p) => p.status === "ACTIVE")
    .flatMap((p) =>
      p.contributions.map((contribution) => ({
        contribution,
        owner: p.organization,
      })),
    );

/** Goods and service items that still need something. Funds are donated (S6), never allocated. */
export const isAllocatable = (item: PublicRequestItem) =>
  item.type !== "FUNDS" &&
  item.status === "OPEN" &&
  toMilli(item.progress.availableQuantity) > ZERO;

/** Stock that can cover the item: the same category and unit, with something left. */
export const matchingStock = (item: PublicRequestItem, stock: OwnedStock[]) =>
  stock.filter(
    ({ contribution }) =>
      contribution.inventory.category.code === item.category.code &&
      contribution.inventory.unit === item.unit &&
      toMilli(contribution.remainingQuantity) > ZERO,
  );

/** The most one proposal may take: the smaller of what the item still needs and what the stock has left. */
export function maxQuantity(available: string, remaining: string): string {
  const a = toMilli(available);
  const r = toMilli(remaining);
  return fromMilli(a < r ? a : r);
}

export const exceeds = (quantity: string, max: string) =>
  toMilli(quantity) > toMilli(max);

/** How much of each item is proposed and still waiting for its owner. Proposals don't reserve, so this is a hint only. */
export function pendingByItem(
  proposals: EventAssignment[],
): Map<string, string> {
  const totals = new Map<string, bigint>();
  for (const p of proposals)
    if (p.status === "PROPOSED")
      totals.set(
        p.item.id,
        (totals.get(p.item.id) ?? ZERO) + toMilli(p.quantity),
      );
  return new Map([...totals].map(([id, milli]) => [id, fromMilli(milli)]));
}
