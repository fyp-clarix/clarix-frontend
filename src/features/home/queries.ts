import { auditApi, queryKeys, reportApi } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

// The Transparency section's data: the 100 newest of each. Live "money-trail" events update the first in place
// (features/live); aid movements are read when the page loads.
const PAGE = { pageSize: 100 };
const ASSIGNMENTS = { action: "ASSIGNMENT_ACCEPTED", pageSize: 100 } as const;
const MISSIONS = { action: "MISSION_COMPLETED", pageSize: 100 } as const;

export function useMoneyTrail() {
  return useQuery({ queryKey: queryKeys.transparency.moneyTrail(PAGE), queryFn: () => auditApi.listMoneyTrail(PAGE) });
}

export function useAidMovements() {
  const assignments = useQuery({ queryKey: queryKeys.transparency.ledger(ASSIGNMENTS), queryFn: () => reportApi.listPublicLedger(ASSIGNMENTS) });
  const missions = useQuery({ queryKey: queryKeys.transparency.ledger(MISSIONS), queryFn: () => reportApi.listPublicLedger(MISSIONS) });
  return { assignments, missions };
}
