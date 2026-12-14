import {
  queryKeys,
  type AidRequest,
  type EventDetail,
  type EventSummary,
  type LiveEventName,
  type LiveMessage,
  type Mission,
  type MoneyTrailEntry,
  type MoneyTrailPage,
  type NotificationPage,
  type NotificationPush,
  type ProviderOrder,
  type PublicAppeal,
  type PublicEventDetail,
  type UnreadCount,
  type Wallet,
} from "@/lib/api";
import { AID_KEYS } from "@/lib/refresh-aid";
import type { QueryClient } from "@tanstack/react-query";

// Each live event's data is exactly what the matching REST read returns to this viewer, so it is written straight into
// that read's cache entry: the page updates without a request. Pushes carrying one row of a
// filtered list refetch the lists instead.

type Write = (client: QueryClient, message: LiveMessage) => void;

/** Replaces a money-trail entry the page already has, or puts a new one at the top of the first page. */
export function upsertEntry(
  page: MoneyTrailPage,
  entry: MoneyTrailEntry,
): MoneyTrailPage {
  const at = page.items.findIndex(
    (e) => e.kind === entry.kind && e.id === entry.id,
  );
  if (at >= 0)
    return { ...page, items: page.items.map((e, i) => (i === at ? entry : e)) };
  if (page.offset > 0) return page;
  return {
    ...page,
    items: [entry, ...page.items].slice(0, page.limit),
    total: page.total + 1,
  };
}

/** Puts a pushed notification at the top of each first page it belongs on (all, or unread), with the new count. */
export function prependNotification(
  page: NotificationPage,
  push: NotificationPush,
  unreadOnly: boolean,
): NotificationPage {
  const { notification, unreadCount } = push;
  const unreadTotal = unreadCount ?? page.unreadCount;
  if (page.items.some((n) => n.id === notification.id))
    return { ...page, unreadCount: unreadTotal };
  if (page.offset > 0 || (unreadOnly && notification.readAt))
    return { ...page, unreadCount: unreadTotal, total: page.total + 1 };
  return {
    ...page,
    items: [notification, ...page.items].slice(0, page.limit),
    total: page.total + 1,
    unreadCount: unreadTotal,
  };
}

const invalidate = (
  client: QueryClient,
  ...keys: readonly (readonly unknown[])[]
) => keys.forEach((queryKey) => void client.invalidateQueries({ queryKey }));

export const CACHE_WRITES: Partial<Record<LiveEventName, Write>> = {
  wallet: (client, { data }) => {
    client.setQueryData(queryKeys.wallet.mine(), data as Wallet);
    // A donation's receipt changes the donor's wallet. Donation lists have no event of their own, so the ones on
    // screen fetch again; the rest are marked stale.
    void client.invalidateQueries({ queryKey: queryKeys.donation.all });
  },
  "organization-wallet": (client, { id, data }) => {
    if (id)
      client.setQueryData(queryKeys.wallet.organization(id), data as Wallet);
  },
  "provider-order": (client, { id, data }) => {
    if (id)
      client.setQueryData(
        queryKeys.providerOrder.detail(id),
        data as ProviderOrder,
      );
  },
  "money-trail": (client, { data }) => {
    client.setQueriesData<MoneyTrailPage>(
      { queryKey: [...queryKeys.transparency.all, "money-trail"] },
      (page) => page && upsertEntry(page, data as MoneyTrailEntry),
    );
    // A new donation or cash-out also changes the public ledger's counts and its donation records.
    invalidate(client, [...queryKeys.transparency.all, "ledger"]);
  },
  notification: (client, { data }) => {
    const push = data as NotificationPush;
    // A replay after a reconnect has no count: the catch-up refetch below sorts it out.
    if (push.unreadCount === null) return;
    client.setQueryData<UnreadCount>(queryKeys.notification.unreadCount(), {
      unreadCount: push.unreadCount,
    });
    for (const [key, page] of client.getQueriesData<NotificationPage>({
      queryKey: [...queryKeys.notification.all, "list"],
    })) {
      const params = key[2] as { unread?: boolean } | undefined;
      if (page)
        client.setQueryData(
          key,
          prependNotification(page, push, Boolean(params?.unread)),
        );
    }
  },
  "unread-count": (client, { data }) => {
    client.setQueryData(
      queryKeys.notification.unreadCount(),
      data as UnreadCount,
    );
    // Read elsewhere (another tab): the lists' read marks are stale.
    invalidate(client, [...queryKeys.notification.all, "list"]);
  },
  request: (client, { id, data }) => {
    if (!id) return;
    client.setQueryData(queryKeys.request.detail(id), data as AidRequest);
    invalidate(
      client,
      [...queryKeys.request.all, "mine"],
      [...queryKeys.request.all, "organization"],
      queryKeys.mission.request(id),
    );
  },
  event: (client, { id, data }) => {
    if (!id) return;
    client.setQueryData(queryKeys.event.detail(id), data as EventDetail);
    invalidate(client, [...queryKeys.event.all, "participations"]);
  },
  "public-event": (client, { id, data }) => {
    if (!id) return;
    // Every public event arrives; only one already in the cache is written.
    if (client.getQueryData(queryKeys.request.publicEvent(id)))
      client.setQueryData(
        queryKeys.request.publicEvent(id),
        data as PublicEventDetail,
      );
    invalidate(
      client,
      [...queryKeys.request.all, "public-events"],
      queryKeys.request.featured(),
      queryKeys.request.places(),
    );
  },
  "public-appeal": (client, { id, data }) => {
    if (!id) return;
    if (client.getQueryData(queryKeys.request.publicAppeal(id)))
      client.setQueryData(
        queryKeys.request.publicAppeal(id),
        data as PublicAppeal,
      );
    invalidate(client, [...queryKeys.request.all, "public-appeals"]);
  },
  // A mission's change (accepted, started, completed, cancelled) moves boards, stock, progress and suggestions too
  // (2026-12-14): the mission itself is written, everything else aid-related is read again.
  mission: (client, { id, data }) => {
    if (!id) return;
    client.setQueryData(queryKeys.mission.detail(id), data as Mission);
    invalidate(
      client,
      [...queryKeys.mission.all, "organization"],
      [...queryKeys.mission.all, "event"],
      [...queryKeys.mission.all, "request"],
      [...queryKeys.mission.all, "portions"],
      ...AID_KEYS.filter((key) => key !== queryKeys.mission.all),
    );
  },
  // These carry one row of a list the page holds per filter, so the lists on screen fetch again instead; an
  // allocation or a participation (with its stock) moves the rest of the aid data as well.
  assignment: (client) => invalidate(client, ...AID_KEYS),
  participation: (client) => invalidate(client, ...AID_KEYS),
  "volunteer-assignment": (client) =>
    invalidate(client, queryKeys.volunteer.all),
  "organization-application": (client) =>
    invalidate(client, [...queryKeys.organization.all, "applications"]),
  "admin-event": (client, { id, data }) => {
    const row = data as EventSummary;
    let found = false;
    client.setQueriesData<{ items: EventSummary[] }>(
      { queryKey: [...queryKeys.event.all, "list"] },
      (page) => {
        if (!page?.items.some((e) => e.id === id)) return page;
        found = true;
        return {
          ...page,
          items: page.items.map((e) => (e.id === id ? row : e)),
        };
      },
    );
    if (!found) invalidate(client, [...queryKeys.event.all, "list"]);
  },
};

/** After a reconnect, what may have changed while the stream was down is fetched again (only missed notifications replay). */
export const CATCH_UP_KEYS = [
  queryKeys.wallet.all,
  queryKeys.providerOrder.all,
  queryKeys.donation.all,
  queryKeys.transparency.all,
  queryKeys.notification.all,
  queryKeys.request.all,
  queryKeys.event.all,
  queryKeys.mission.all,
  queryKeys.volunteer.all,
  queryKeys.organization.all,
  ...AID_KEYS,
];
