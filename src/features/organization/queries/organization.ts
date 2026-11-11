import { type ListOrganizationsParams, organizationApi, queryKeys } from "@/lib/api";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const PAGE_SIZE = 20;

/** One page of the public directory; the previous page stays on screen while the next loads. */
export function useOrganizations(params: ListOrganizationsParams) {
  return useQuery({
    queryKey: queryKeys.organization.list(params),
    queryFn: () => organizationApi.listOrganizations(params),
    placeholderData: keepPreviousData,
  });
}

/** The account's latest application, or null if it never applied. Pass false while signed out. */
export function useMyApplication(enabled = true) {
  return useQuery({
    queryKey: queryKeys.organization.mine(),
    queryFn: organizationApi.getMyApplication,
    enabled,
  });
}

/** Submits an application and caches it as the account's latest, so the page shows its status at once. */
export function useApply() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: organizationApi.apply,
    onSuccess: (application) => queryClient.setQueryData(queryKeys.organization.mine(), application),
  });
}
