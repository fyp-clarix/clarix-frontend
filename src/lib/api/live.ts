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
