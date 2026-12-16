"use client";

import { useSyncExternalStore } from "react";

const subscribe = (fn: () => void) => {
  window.addEventListener("resize", fn);
  return () => window.removeEventListener("resize", fn);
};
const viewport = () => `${window.innerWidth}x${window.innerHeight}`;

/**
 * The chat card's size: nearly the whole screen and docked to the bottom on phones; elsewhere at most 38rem tall and
 * lifted off the bottom edge, with room left above for the cat sitting on it.
 */
export function useDeskHeight() {
  const [w, h] = useSyncExternalStore(subscribe, viewport, () => "1280x800")
    .split("x")
    .map(Number);
  return w < 640
    ? { height: h - 78, lift: 0 }
    : { height: Math.max(320, Math.min(608, h - 112)), lift: 16 };
}
