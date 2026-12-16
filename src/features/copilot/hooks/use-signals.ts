"use client";

import {
  ApiError,
  copilotApi,
  onLive,
  type LiveEventName,
  type Nudge,
  type Signal,
  type SignalTrigger,
} from "@/lib/api";
import { currentPageContext, subscribePageContext } from "@/lib/page-context";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { isQuiet, mutedKeys } from "../lib/muted";

/** Wait for the screen to settle before telling Sirius about it. */
const SETTLE = 1_200;
/** Never more often than this, whatever happens on screen. */
const GAP = 3_000;
/** The same screen is not announced again within this long. */
const REPEAT = 45_000;
/** Live changes Sirius may want to react to, and the resource name each goes by. */
const LIVE: LiveEventName[] = [
  "assignment",
  "volunteer-assignment",
  "participation",
  "mission",
  "request",
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Keeps Sirius informed of what the user is doing: sends a small signal when the page, an open dialog or a work form
 * changes, when something on screen changes live, and after one of Sirius's own actions. `paused` holds signals back
 * (a nudge is showing, or the chat is open). The answer, when there is one, is a nudge for `onNudge`.
 */
export function useSignals(paused: boolean, onNudge: (nudge: Nudge) => void) {
  const pathname = usePathname();
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef<Pick<Signal, "trigger" | "live" | "doneKind"> | null>(
    null,
  );
  const lastSent = useRef(0);
  const lastScreen = useRef({ shape: "", at: 0 });
  const backOffUntil = useRef(0);
  const inFlight = useRef(false);
  const state = useRef({ paused, onNudge });
  useEffect(() => {
    state.current = { paused, onNudge };
  });

  const flush = useCallback(async () => {
    const what = pending.current;
    pending.current = null;
    const now = Date.now();
    if (
      !what ||
      inFlight.current ||
      state.current.paused ||
      isQuiet(now) ||
      now < backOffUntil.current ||
      document.visibilityState !== "visible"
    )
      return;
    const pageContext = currentPageContext();
    if (!pageContext) return;
    // The same screen again (a re-render, a refetch) says nothing new.
    const shape = JSON.stringify([what.trigger, pageContext]);
    if (
      what.trigger !== "live" &&
      what.trigger !== "done" &&
      shape === lastScreen.current.shape &&
      now - lastScreen.current.at < REPEAT
    )
      return;
    lastScreen.current = { shape, at: now };
    lastSent.current = now;
    inFlight.current = true;
    try {
      const nudge = await copilotApi.sendSignal({
        ...what,
        pageContext,
        muted: mutedKeys(now),
      });
      if (nudge && !state.current.paused && !isQuiet())
        state.current.onNudge(nudge);
    } catch (error) {
      // Not available, or asked to slow down: stay quiet for a while instead of retrying.
      const status = error instanceof ApiError ? error.status : 0;
      backOffUntil.current =
        Date.now() + (status === 429 || status === 503 ? 60_000 : 30_000);
    } finally {
      inFlight.current = false;
    }
  }, []);

  const schedule = useCallback(
    (
      trigger: SignalTrigger,
      extra?: Pick<Signal, "live" | "doneKind">,
      wait = SETTLE,
    ) => {
      // A specific trigger is worth more than "the view changed": that keeps what is waiting. Anything else replaces
      // it whole, so one trigger never carries another's details (a dialog signal with a live record is refused).
      if (!(pending.current && trigger === "view"))
        pending.current = { trigger, ...extra };
      window.clearTimeout(timer.current);
      const since = Date.now() - lastSent.current;
      timer.current = window.setTimeout(
        () => void flush(),
        Math.max(wait, GAP - since),
      );
    },
    [flush],
  );

  // The page, a dialog or a form changed.
  useEffect(() => {
    let before = currentPageContext();
    const onChange = () => {
      const now = currentPageContext();
      const trigger: SignalTrigger =
        now?.dialog !== before?.dialog
          ? "dialog"
          : JSON.stringify(now?.form) !== JSON.stringify(before?.form)
            ? "form"
            : "view";
      before = now;
      schedule(trigger);
    };
    return subscribePageContext(onChange);
  }, [schedule]);

  // A page that publishes nothing about itself still counts as somewhere new.
  useEffect(() => {
    schedule("view");
  }, [pathname, schedule]);

  // Something changed live while the user was looking.
  useEffect(() => {
    const offs = LIVE.map((resource) =>
      onLive(resource, (message) => {
        const id = (message.data as { id?: unknown } | null)?.id;
        if (typeof id === "string" && UUID.test(id))
          schedule("live", { live: { resource, id } });
        else schedule("view");
      }),
    );
    return () => offs.forEach((off) => off());
  }, [schedule]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** Sirius just finished something: look again right away, so it can offer the next step. */
  const after = useCallback(
    (doneKind: string) => schedule("done", { doneKind }, 600),
    [schedule],
  );
  return { after };
}
