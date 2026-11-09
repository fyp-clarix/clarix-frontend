"use client";

import { SplitFlap } from "@/components/display/split-flap";
import { cn } from "@/lib/utils";
import { useEffect, useState, useSyncExternalStore } from "react";
import styles from "./relief-board.module.css";

// Requests move through these in order and then start again. Tone colours the status tiles.
const STATUSES = [
  { text: "NEEDS MATCH", tone: styles.dim },
  { text: "PROPOSED", tone: undefined },
  { text: "AWAIT LEAD", tone: styles.await }, // brass: a person has to decide
  { text: "APPROVED", tone: styles.ok },
  { text: "IN MISSION", tone: undefined },
  { text: "COMPLETED*", tone: styles.ok }, // * contributor-submitted proof, not verified delivery
] as const;

// Synthetic requests at real public places.
const INITIAL = [
  { place: "KUALA KRAI", status: 2 },
  { place: "DUNGUN", status: 4 },
  { place: "TEMERLOH", status: 3 },
  { place: "PEKAN", status: 0 },
  { place: "SIBU", status: 5 },
];

const TILES = 11;
const TICK_MS = 3600;

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const mq = matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/** The landing prototype's relief board: synthetic requests whose statuses tick forward. Still under reduced motion. */
export function ReliefBoard({ className }: { className?: string }) {
  const reduced = useSyncExternalStore(subscribe, () => matchMedia(REDUCED).matches, () => true);
  const [rows, setRows] = useState(INITIAL);

  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setRows((prev) => {
        const i = Math.floor(Math.random() * prev.length);
        return prev.map((r, k) => (k === i ? { ...r, status: (r.status + 1) % STATUSES.length } : r));
      });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [reduced]);

  return (
    <figure className={cn(styles.board, className)}>
      <div className={styles.grid} aria-hidden="true">
        <span className={styles.head}>Location</span>
        <span className={styles.head}>Status</span>
        {rows.map((r) => {
          const s = STATUSES[r.status];
          return (
            <div key={r.place} className={styles.row}>
              <SplitFlap className={styles.cell} text={r.place} length={TILES} instant={reduced} />
              <SplitFlap className={cn(styles.cell, s.tone)} text={s.text} length={TILES} instant={reduced} />
            </div>
          );
        })}
      </div>
      <figcaption className={styles.note}>Simulated relief board · * proof is contributor-submitted</figcaption>
    </figure>
  );
}
