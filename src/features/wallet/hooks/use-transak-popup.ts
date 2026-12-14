"use client";

import type { RampSession } from "@/lib/api";
import { useEffect, useRef, useState } from "react";
import { TRANSAK_WINDOW } from "../constants";

export type BlockedLink = { url: string; expiresAt: string };

/** A started order and Transak's window for it; null when the browser blocked the window (then it can't be watched). */
export type StartedOrder = { session: RampSession; window: Window | null };

/**
 * Opens Transak's window for a new order. Browsers block window.open after an await, so `prepare` opens it blank in the
 * click itself (before form validation), and `start` points it at the widget link once the order exists. If the
 * browser blocked it anyway, the link is kept for an "Open Transak" button until it expires; it is single use, so it is
 * never cached or reopened.
 */
export function useTransakPopup() {
  const [blocked, setBlocked] = useState<BlockedLink | null>(null);
  const prepared = useRef<Window | null>(null);

  // Drop the fallback link when it expires.
  useEffect(() => {
    if (!blocked) return;
    const timer = window.setTimeout(
      () => setBlocked(null),
      Math.max(0, Date.parse(blocked.expiresAt) - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [blocked]);

  /** Call synchronously in the click or submit event, before anything async. */
  function prepare() {
    setBlocked(null);
    prepared.current = window.open(
      "",
      TRANSAK_WINDOW.name,
      TRANSAK_WINDOW.features,
    );
  }

  /** Closes a prepared window that won't be used (the form was invalid). */
  function abort() {
    prepared.current?.close();
    prepared.current = null;
  }

  /** Creates the order, then sends the prepared window to Transak; on failure the window closes. */
  async function start(
    create: () => Promise<RampSession>,
  ): Promise<StartedOrder> {
    const popup = prepared.current;
    prepared.current = null;
    try {
      const session = await create();
      if (popup && !popup.closed) {
        // The Transak page can't reach back into Clarix through window.opener.
        popup.opener = null;
        popup.location.href = session.widgetUrl;
        return { session, window: popup };
      }
      setBlocked({
        url: session.widgetUrl,
        expiresAt: session.widgetUrlExpiresAt,
      });
      return { session, window: null };
    } catch (error) {
      popup?.close();
      throw error;
    }
  }

  return { prepare, abort, start, blocked, dismiss: () => setBlocked(null) };
}
