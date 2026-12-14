import type { PublicLedger } from "@/lib/api";
import { useState } from "react";
import {
  mergeLedger,
  summarize,
  type LedgerEntry,
  type LedgerSummary,
} from "../lib/ledger";
import { useAidMovements, useMoneyTrail } from "../queries";

export type Ledger = {
  entries: LedgerEntry[];
  summary: LedgerSummary;
  /** Every action in the whole log, public kinds and private ones (counted only). */
  counts: PublicLedger["counts"];
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
};

/** The money trail and the aid movements as one list, with the last seven days' totals. */
export function useLedger(): Ledger {
  const trail = useMoneyTrail();
  const { assignments, missions, donations } = useAidMovements();
  // The seven days end today; a page left open overnight keeps its first day until it reloads.
  const [now] = useState(Date.now);
  const entries = mergeLedger(trail.data?.items ?? [], [
    ...(assignments.data?.items ?? []),
    ...(missions.data?.items ?? []),
    ...(donations.data?.items ?? []),
  ]);
  return {
    entries,
    summary: summarize(entries, now),
    counts: assignments.data?.counts ?? [],
    isLoading: trail.isLoading || assignments.isLoading || missions.isLoading,
    isError: trail.isError || assignments.isError || missions.isError,
    retry: () =>
      [trail, assignments, missions].forEach(
        (q) => q.isError && void q.refetch(),
      ),
  };
}
