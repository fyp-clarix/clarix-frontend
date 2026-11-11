import { accountApi, type ListApplicationsParams, organizationApi, queryKeys, type ListAccountsParams } from "@/lib/api";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const PAGE_SIZE = 20;

/** One page of the account table; the previous page stays on screen while the next loads. */
export function useAccounts(params: ListAccountsParams) {
  return useQuery({
    queryKey: queryKeys.account.list(params),
    queryFn: () => accountApi.listAccounts(params),
    placeholderData: keepPreviousData,
  });
}

/** Totals for the count tiles. */
export function useAccountCounts() {
  return useQuery({ queryKey: queryKeys.account.counts(), queryFn: accountApi.countAccounts });
}

/** Changes an account's status, then refreshes the table and the counts whether or not it worked. */
export function useAccountStatusChange(action: "suspend" | "reactivate") {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action === "suspend" ? accountApi.suspendAccount : accountApi.reactivateAccount,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.account.all }),
  });
}

/** One page of the review queue, optionally one status. */
export function useApplications(params: ListApplicationsParams) {
  return useQuery({
    queryKey: queryKeys.organization.applications(params),
    queryFn: () => organizationApi.listApplications(params),
    placeholderData: keepPreviousData,
  });
}

/** Approves or rejects, then refreshes the queue and the public list whether or not it worked. */
export function useReviewApplication(action: "approve" | "reject") {
  const queryClient = useQueryClient();
  const review = action === "approve" ? organizationApi.approveApplication : organizationApi.rejectApplication;

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => review(id, { reason }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.organization.all }),
  });
}
