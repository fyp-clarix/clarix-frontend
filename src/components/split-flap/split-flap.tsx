"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./split-flap.module.css";

const CHARSET = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789*-.,/·→";

type SplitFlapProps = {
  text: string;
  length: number;
  className?: string;
  /** Set the letters without flipping (reduced motion). */
  instant?: boolean;
  /** Wait until the tiles scroll into view before flipping. */
  whenVisible?: boolean;
};

/** Split-flap tiles that cycle through the character set to reach each letter. */
export function SplitFlap({ text, length, className, instant, whenVisible }: SplitFlapProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(!whenVisible);

  useEffect(() => {
    if (seen || !ref.current) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setSeen(true), { threshold: 0.4 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);

  useEffect(() => {
    const host = ref.current;
    if (!host || !seen) return;
    const timers: number[] = [];
    const target = text.toUpperCase().padEnd(length).slice(0, length);
    Array.from(host.children).forEach((node, i) => {
      const ch = node as HTMLSpanElement;
      const goal = target[i];
      if (instant) {
        ch.textContent = goal;
        return;
      }
      const from = Math.max(0, CHARSET.indexOf(ch.textContent ?? " "));
      const to = CHARSET.indexOf(goal);
      if (CHARSET[from] === goal) return;
      const steps = Math.min(to < 0 ? 1 : (to - from + CHARSET.length) % CHARSET.length, 9 + (i % 4));
      let k = 0;
      const step = () => {
        k++;
        ch.classList.remove(styles.f);
        void ch.offsetWidth; // restart the flip animation
        ch.classList.add(styles.f);
        ch.textContent = k >= steps ? goal : CHARSET[(from + k) % CHARSET.length];
        if (k < steps) timers.push(window.setTimeout(step, 52));
      };
      timers.push(window.setTimeout(step, i * 26));
    });
    return () => timers.forEach(clearTimeout);
  }, [text, length, instant, seen]);

  return (
    <div ref={ref} className={className ? `${styles.flap} ${className}` : styles.flap} role="img" aria-label={text.trim() || undefined}>
      {Array.from({ length }, (_, i) => (
        <span key={i} className={styles.ch} aria-hidden="true">
          {" "}
        </span>
      ))}
    </div>
  );
}
