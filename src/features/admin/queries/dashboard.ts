import { accountApi, agentApi, auditApi, eventApi, notificationApi, organizationApi, queryKeys, reportApi } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

// ── Dashboard: small reads on the same keys as the pages they summarise ──

export function useDashboardAccountCounts() {
  return useQuery({ queryKey: queryKeys.account.counts(), queryFn: accountApi.countAccounts });
}

/** Applications waiting for review (a few to list) and how many organizations are verified. */
export function useDashboardOrganizations() {
  const pending = { status: "PENDING" as const, pageSize: 5 };
  const verified = { status: "VERIFIED" as const, pageSize: 1 };
  return {
    pending: useQuery({ queryKey: queryKeys.organization.applications(pending), queryFn: () => organizationApi.listApplications(pending) }),
    verified: useQuery({ queryKey: queryKeys.organization.applications(verified), queryFn: () => organizationApi.listApplications(verified) }),
  };
}

export function useDashboardEvents() {
  const params = { pageSize: 100 };
  return useQuery({ queryKey: queryKeys.event.list(params), queryFn: () => eventApi.listEvents(params) });
}

export function useDashboardAppealUrgency() {
  return useQuery({ queryKey: queryKeys.urgency.appeals(), queryFn: agentApi.getAppealUrgency });
}

/** The newest batch written to the blockchain. */
export function useDashboardLatestBatch() {
  const params = { pageSize: 1 };
  return useQuery({ queryKey: queryKeys.transparency.batches(params), queryFn: () => auditApi.listAnchorBatches(params) });
}

/** Platform-wide completed work: the leaderboard's totals (its signed-in route). */
export function useDashboardTotals() {
  const params = { scope: "all", kind: "all", period: "all", sort: "points", limit: 1 } as const;
  return useQuery({ queryKey: queryKeys.report.leaderboard(params, true), queryFn: () => reportApi.getLeaderboard(params, true) });
}

/** Unread system health alerts, from the admin's own notifications. */
export function useDashboardHealthAlerts() {
  const params = { unread: true, pageSize: 50 };
  return useQuery({
    queryKey: queryKeys.notification.list(params),
    queryFn: () => notificationApi.listNotifications(params),
    select: (page) => page.items.filter((n) => n.type === "SYSTEM_HEALTH_ALERT"),
  });
}
