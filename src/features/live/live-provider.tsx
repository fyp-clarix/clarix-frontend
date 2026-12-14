"use client";

import {
  emitLive,
  openLiveStream,
  type LiveEventName,
  type LiveMessage,
} from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { useSignedIn } from "./hooks/use-signed-in";
import { CACHE_WRITES, CATCH_UP_KEYS } from "./lib/cache-writes";

/**
 * One live stream per tab (S8): the signed-in stream, or the public one when signed out, reopened when that changes.
 * Pushed data goes straight into the TanStack Query cache, so the pages showing it update without polling.
 */
export function LiveProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const signedIn = useSignedIn();

  useEffect(() => {
    if (signedIn === null) return;
    const source = openLiveStream(signedIn);
    for (const [name, write] of Object.entries(CACHE_WRITES) as [
      LiveEventName,
      (typeof CACHE_WRITES)[LiveEventName],
    ][]) {
      source.addEventListener(name, (event) => {
        try {
          const message = JSON.parse(
            (event as MessageEvent<string>).data,
          ) as LiveMessage;
          write?.(client, message);
          emitLive(name, message);
        } catch {
          // A malformed event is dropped; the next page load has the data.
        }
      });
    }
    // The browser reconnects by itself; every "ready" after the first is a reconnect.
    let opened = 0;
    source.addEventListener("ready", () => {
      if (opened++)
        CATCH_UP_KEYS.forEach(
          (queryKey) => void client.invalidateQueries({ queryKey }),
        );
    });
    return () => source.close();
  }, [client, signedIn]);

  return children;
}
