import {
  lookupApi,
  queryKeys,
  reportApi,
  requestApi,
  type LeaderboardParams,
  type ListPublicLedgerParams,
} from "@/lib/api";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

// Reports are snapshots calculated when opened (public ones cached a minute on the server). A 403 or 404 is final.
const once = {
  retry: (failures: number, error: unknown) =>
    failures < 2 &&
    !(
      error instanceof Error &&
      "status" in error &&
      [403, 404].includes((error as { status: number }).status)
    ),
};

export const usePublicEventReport = (eventId: string) =>
  useQuery({
    queryKey: queryKeys.report.publicEvent(eventId),
    queryFn: () => reportApi.getPublicEventReport(eventId),
    ...once,
  });

export const useOrganizationProfile = (orgId: string) =>
  useQuery({
    queryKey: queryKeys.report.organization(orgId),
    queryFn: () => reportApi.getOrganizationProfile(orgId),
    ...once,
  });

/** R4: the signed-in account's statement, or the organization's when orgId is set. */
export const useStatement = (orgId: string | null) =>
  useQuery({
    queryKey: queryKeys.report.statement(orgId),
    queryFn: () =>
      orgId
        ? reportApi.getOrganizationStatement(orgId)
        : reportApi.getMyStatement(),
    ...once,
  });

/** R1 through the lead organization, or through admin when orgId is null. */
export const useEventReport = (orgId: string | null, eventId: string) =>
  useQuery({
    queryKey: orgId
      ? queryKeys.report.event(orgId, eventId)
      : queryKeys.report.adminEvent(eventId),
    queryFn: () =>
      orgId
        ? reportApi.getEventReport(orgId, eventId)
        : reportApi.getAdminEventReport(eventId),
    ...once,
  });

export const useContributionReport = (orgId: string, enabled = true) =>
  useQuery({
    queryKey: queryKeys.report.contribution(orgId),
    queryFn: () => reportApi.getContributionReport(orgId),
    enabled,
    ...once,
  });

export const useInventoryReport = (orgId: string) =>
  useQuery({
    queryKey: queryKeys.report.inventory(orgId),
    queryFn: () => reportApi.getInventoryReport(orgId),
    ...once,
  });

/** The leaderboard; the previous board stays shown (dimmed) while a filter change loads. */
export const useLeaderboard = (params: LeaderboardParams, signedIn: boolean) =>
  useQuery({
    queryKey: queryKeys.report.leaderboard(params, signedIn),
    queryFn: () => reportApi.getLeaderboard(params, signedIn),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

/** Filter options: categories (seeded, never change) and the public events, on the same keys as their own pages. */
export const useLeaderboardCategories = () =>
  useQuery({
    queryKey: queryKeys.lookup.categories(),
    queryFn: lookupApi.listCategories,
    staleTime: Infinity,
    select: (d) => d.items,
  });

export const useLeaderboardEvents = () => {
  const params = { pageSize: 100 };
  return useQuery({
    queryKey: queryKeys.request.publicEvents(params),
    queryFn: () => requestApi.listPublicEvents(params),
    select: (d) => d.items,
  });
};

/** An organization's public records for its profile, on the Transparency page's ledger key. */
export const useOrganizationActivity = (params: ListPublicLedgerParams) =>
  useQuery({
    queryKey: queryKeys.transparency.ledger(params),
    queryFn: () => reportApi.listPublicLedger(params),
    placeholderData: keepPreviousData,
  });
