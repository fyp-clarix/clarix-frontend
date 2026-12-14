"use client";

import { useState } from "react";

/**
 * A class that briefly tints an element when `value` changes after the first render, so a live update is noticed
 * without a banner. Two identical keyframes alternate so each change restarts the animation. Reduced motion: none.
 * Pass a primitive that changes exactly when the shown data does (a status, "done/target", an updatedAt).
 */
export function useLiveFlash(
  value: string | number | null | undefined,
): string {
  const [shown, setShown] = useState(value);
  const [changes, setChanges] = useState(0);
  if (value !== shown) {
    setShown(value);
    setChanges(changes + 1);
  }
  if (changes === 0) return "";
  return changes % 2
    ? "motion-safe:animate-[live-flash-a_1s_ease-out]"
    : "motion-safe:animate-[live-flash-b_1s_ease-out]";
}
