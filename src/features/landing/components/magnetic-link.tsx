"use client";

import Link from "next/link";
import { useEffect, useRef, type ComponentProps } from "react";

/** A link that leans toward the cursor when it comes close. Still under reduced motion. */
export function MagneticLink(props: ComponentProps<typeof Link>) {
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onMove = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      el.style.transform =
        Math.hypot(dx, dy) < 160
          ? `translate(${dx * 0.18}px,${dy * 0.28}px)`
          : "";
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  return <Link ref={ref} {...props} />;
}
