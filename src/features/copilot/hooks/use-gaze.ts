"use client";

import { useEffect, type RefObject } from "react";

/**
 * Points an element's `--gx` / `--gy` (each -1 to 1) at the mouse, so the cat's pupils follow it. Written straight to
 * the style, once per frame at most, so following the pointer never re-renders anything.
 */
export function useGaze(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const paint = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const dx = x - (box.left + box.width / 2);
      const dy = y - (box.top + box.height / 2);
      // Full deflection from about a third of the screen away; closer than that it eases in.
      const reach = Math.max(240, window.innerWidth / 3);
      el.style.setProperty("--gx", clamp(dx / reach).toFixed(3));
      el.style.setProperty("--gy", clamp(dy / reach).toFixed(3));
    };
    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      frame ||= requestAnimationFrame(paint);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
      el.style.removeProperty("--gx");
      el.style.removeProperty("--gy");
    };
  }, [ref, enabled]);
}

const clamp = (n: number) => Math.max(-1, Math.min(1, n));
