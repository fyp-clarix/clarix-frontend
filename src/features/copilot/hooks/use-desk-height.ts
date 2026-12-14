"use client";

import { useSyncExternalStore } from "react";

const subscribe = (fn: () => void) => {
  window.addEventListener("resize", fn);
  return () => window.removeEventListener("resize", fn);
};
const viewport = () => `${window.innerWidth}x${window.innerHeight}`;

/** The desk panel's height: nearly the whole screen on phones, at most 40rem elsewhere. */
export function useDeskHeight() {
  const [w, h] = useSyncExternalStore(subscribe, viewport, () => "1280x800")
    .split("x")
    .map(Number);
  return w < 640 ? h - 12 : Math.min(640, h - 96);
}
