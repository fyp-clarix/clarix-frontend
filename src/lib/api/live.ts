// The live stream (S8): one server-sent events connection per tab. Not openapi-fetch: EventSource is the browser's own
// client, which reconnects by itself and sends Last-Event-ID. Same origin, so the session cookie goes with it.

/** Signed in (with the session cookie) or signed out (public events and the money trail only). */
export const LIVE_URL = { signedIn: "/api/v1/live", signedOut: "/api/v1/public/live" } as const;

/** Each event is named after the resource that changed; ready opens the stream and ping keeps it alive. */
export type LiveEventName =
  | "notification"
  | "unread-count"
  | "wallet"
  | "organization-wallet"
  | "provider-order"
  | "request"
  | "event"
  | "public-event"
  | "public-appeal"
  | "mission"
  | "assignment"
  | "participation"
  | "volunteer-assignment"
  | "money-trail"
  | "organization-application"
  | "admin-event"
  | "ready"
  | "ping";

/** What every event carries: the resource's id and exactly what its REST read returns to this viewer. */
export type LiveMessage<T = unknown> = { id: string | null; data: T };

export function openLiveStream(signedIn: boolean): EventSource {
  return new EventSource(signedIn ? LIVE_URL.signedIn : LIVE_URL.signedOut);
}

// A tiny bus so a feature can react to a live event (a toast, say) without reaching into the live feature. The
// provider emits every parsed message here after writing the cache.
type Listener = (message: LiveMessage) => void;
const listeners = new Map<LiveEventName, Set<Listener>>();

/** Calls fn for each live event of that name; returns the unsubscribe. */
export function onLive(name: LiveEventName, fn: Listener): () => void {
  const set = listeners.get(name) ?? new Set<Listener>();
  set.add(fn);
  listeners.set(name, set);
  return () => void set.delete(fn);
}

export function emitLive(name: LiveEventName, message: LiveMessage): void {
  listeners.get(name)?.forEach((fn) => fn(message));
}
