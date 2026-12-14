import { auditApi, queryKeys, reportApi } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

// The Transparency page's data: the 100 newest of each. Live "money-trail" events update the first in place
// (features/live); aid movements are read when the page loads.
const PAGE = { pageSize: 100 };
const ASSIGNMENTS = { action: "ASSIGNMENT_ACCEPTED", pageSize: 100 } as const;
const MISSIONS = { action: "MISSION_COMPLETED", pageSize: 100 } as const;
const DONATIONS = { action: "DONATION_CONFIRMED", pageSize: 100 } as const;
const BATCHES = { pageSize: 100 };

export function useMoneyTrail() {
  return useQuery({
    queryKey: queryKeys.transparency.moneyTrail(PAGE),
    queryFn: () => auditApi.listMoneyTrail(PAGE),
  });
}

export function useAidMovements() {
  const assignments = useQuery({
    queryKey: queryKeys.transparency.ledger(ASSIGNMENTS),
    queryFn: () => reportApi.listPublicLedger(ASSIGNMENTS),
  });
  const missions = useQuery({
    queryKey: queryKeys.transparency.ledger(MISSIONS),
    queryFn: () => reportApi.listPublicLedger(MISSIONS),
  });
  // Listed through the money trail; read here only for each donation's blockchain state.
  const donations = useQuery({
    queryKey: queryKeys.transparency.ledger(DONATIONS),
    queryFn: () => reportApi.listPublicLedger(DONATIONS),
  });
  return { assignments, missions, donations };
}

/** The batches written to the blockchain, newest first: how much of the log is recorded, and when last. */
export function useAnchorBatches() {
  return useQuery({
    queryKey: queryKeys.transparency.batches(BATCHES),
    queryFn: () => auditApi.listAnchorBatches(BATCHES),
  });
}

/** One public record with its proof, for the check. Not cached for long: a waiting record may be recorded soon. */
export function useActivityProof(activityId: string | null) {
  return useQuery({
    queryKey: queryKeys.transparency.proof(activityId ?? ""),
    queryFn: () => auditApi.getActivityProof(activityId!),
    enabled: !!activityId,
    staleTime: 0,
  });
}
