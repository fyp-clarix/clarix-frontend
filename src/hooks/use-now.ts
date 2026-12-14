"use client";

import { useSyncExternalStore } from "react";

// One shared clock, read after hydration and ticking each minute, so components can show "5 min ago" without
// reading the time while rendering (Next refuses that in a prerender) or setting state in an effect.
let now = 0;
let ticker: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!ticker) {
    now = Date.now();
    ticker = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 60_000);
  }
  listener();
  return () => {
    listeners.delete(listener);
    if (!listeners.size && ticker) {
      clearInterval(ticker);
      ticker = undefined;
    }
  };
}

/** Milliseconds since the epoch, updated every minute; 0 on the server and before hydration. */
export function useNow() {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => 0,
  );
}
