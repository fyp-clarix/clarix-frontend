import { queryKeys, type LiveEventName, type LiveMessage, type MoneyTrailEntry, type MoneyTrailPage, type ProviderOrder, type Wallet } from "@/lib/api";
import type { QueryClient } from "@tanstack/react-query";

// Each live event's data is exactly what the matching REST read returns to this viewer, so it is written straight into
// that read's cache entry: the page updates without a request. Events no page handles yet are ignored.

type Write = (client: QueryClient, message: LiveMessage) => void;

/** Replaces a money-trail entry the page already has, or puts a new one at the top of the first page. */
export function upsertEntry(page: MoneyTrailPage, entry: MoneyTrailEntry): MoneyTrailPage {
  const at = page.items.findIndex((e) => e.kind === entry.kind && e.id === entry.id);
  if (at >= 0) return { ...page, items: page.items.map((e, i) => (i === at ? entry : e)) };
  if (page.offset > 0) return page;
  return { ...page, items: [entry, ...page.items].slice(0, page.limit), total: page.total + 1 };
}

export const CACHE_WRITES: Partial<Record<LiveEventName, Write>> = {
  wallet: (client, { data }) => {
    client.setQueryData(queryKeys.wallet.mine(), data as Wallet);
    // A donation's receipt changes the donor's wallet. Donation lists have no event of their own, so the ones on
    // screen fetch again; the rest are marked stale.
    void client.invalidateQueries({ queryKey: queryKeys.donation.all });
  },
  "organization-wallet": (client, { id, data }) => {
    if (id) client.setQueryData(queryKeys.wallet.organization(id), data as Wallet);
  },
  "provider-order": (client, { id, data }) => {
    if (id) client.setQueryData(queryKeys.providerOrder.detail(id), data as ProviderOrder);
  },
  "money-trail": (client, { data }) => {
    client.setQueriesData<MoneyTrailPage>({ queryKey: [...queryKeys.transparency.all, "money-trail"] }, (page) => page && upsertEntry(page, data as MoneyTrailEntry));
  },
};

/** After a reconnect, what may have changed while the stream was down is fetched again (only missed notifications replay). */
export const CATCH_UP_KEYS = [queryKeys.wallet.all, queryKeys.providerOrder.all, queryKeys.donation.all, queryKeys.transparency.all];
