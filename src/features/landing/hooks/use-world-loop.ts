"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Runs the landing engine while the page is shown. The engine (three.js, Lenis, scenes) is
 * imported on the client only, so it stays out of the server render and the first bundle.
 */
export function useWorldLoop(rootRef: RefObject<HTMLElement | null>, onAgentsEnter: () => void) {
  const onEnter = useRef(onAgentsEnter);
  useEffect(() => {
    onEnter.current = onAgentsEnter;
  }, [onAgentsEnter]);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    import("../lib/engine").then(({ startLanding }) => {
      if (cancelled || !rootRef.current) return;
      stop = startLanding(rootRef.current, { onAgentsEnter: () => onEnter.current() });
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [rootRef]);
}
