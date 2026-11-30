import { useState } from "react";
import { mergeLedger, summarize, type LedgerEntry, type LedgerSummary } from "../lib/ledger";
import { useAidMovements, useMoneyTrail } from "../queries";

export type Ledger = { entries: LedgerEntry[]; summary: LedgerSummary; isLoading: boolean; isError: boolean; retry: () => void };

/** The money trail and the aid movements as one list, with the last seven days' totals. */
export function useLedger(): Ledger {
  const trail = useMoneyTrail();
  const { assignments, missions } = useAidMovements();
  // The seven days end today; a page left open overnight keeps its first day until it reloads.
  const [now] = useState(Date.now);
  const entries = mergeLedger(trail.data?.items ?? [], [...(assignments.data?.items ?? []), ...(missions.data?.items ?? [])]);
  return {
    entries,
    summary: summarize(entries, now),
    isLoading: trail.isLoading || assignments.isLoading || missions.isLoading,
    isError: trail.isError || assignments.isError || missions.isError,
    retry: () => [trail, assignments, missions].forEach((q) => q.isError && void q.refetch()),
  };
}
