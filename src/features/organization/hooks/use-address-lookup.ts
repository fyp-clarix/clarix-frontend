"use client";

import { reverseGeocode, type FoundAddress } from "@/lib/geocode";
import { useCallback, useEffect, useRef, useState } from "react";

export type LookupState = "idle" | "looking" | "found" | "none" | "failed";

/**
 * Looks up the address at a placed map point. Only the latest point counts: moving the pin again cancels the
 * lookup still running, so an old answer never overwrites a newer one.
 */
export function useAddressLookup() {
  const [state, setState] = useState<LookupState>("idle");
  const running = useRef<AbortController | null>(null);

  useEffect(() => () => running.current?.abort(), []);

  const lookUp = useCallback(
    async (
      latitude: number,
      longitude: number,
      apply: (found: FoundAddress) => void,
    ) => {
      running.current?.abort();
      const controller = new AbortController();
      running.current = controller;
      setState("looking");
      try {
        const found = await reverseGeocode(
          latitude,
          longitude,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (found) apply(found);
        setState(found ? "found" : "none");
      } catch {
        if (!controller.signal.aborted) setState("failed");
      }
    },
    [],
  );

  const reset = useCallback(() => {
    running.current?.abort();
    setState("idle");
  }, []);

  return { state, lookUp, reset };
}
