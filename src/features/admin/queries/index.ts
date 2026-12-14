import {
  accountApi,
  eventApi,
  organizationApi,
  queryKeys,
  type CreateEventBody,
  type ListAccountsParams,
  type ListApplicationsParams,
  type ListEventsParams,
} from "@/lib/api";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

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
  return useQuery({
    queryKey: queryKeys.account.counts(),
    queryFn: accountApi.countAccounts,
  });
}

/** Changes an account's status, then refreshes the table and the counts whether or not it worked. */
export function useAccountStatusChange(action: "suspend" | "reactivate") {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn:
      action === "suspend"
        ? accountApi.suspendAccount
        : accountApi.reactivateAccount,
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.account.all }),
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
  const review =
    action === "approve"
      ? organizationApi.approveApplication
      : organizationApi.rejectApplication;

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      review(id, { reason }),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.organization.all }),
  });
}

/** One page of events, optionally one status; the previous page stays on screen while the next loads. */
export function useEvents(params: ListEventsParams) {
  return useQuery({
    queryKey: queryKeys.event.list(params),
    queryFn: () => eventApi.listEvents(params),
    placeholderData: keepPreviousData,
  });
}

/** Creates an official event; it waits for its lead. */
/**
 * Creates an event, then uploads its cover if one was chosen. The event is kept when only the cover fails:
 * coverSaved says so, and the cover can be added again from the event's page.
 */
export function useCreateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      body,
      cover,
    }: {
      body: CreateEventBody;
      cover: File | null;
    }) => {
      const event = await eventApi.createEvent(body);
      let coverSaved = true;
      if (cover)
        coverSaved = await eventApi.uploadCover(event.id, cover).then(
          () => true,
          () => false,
        );
      return { event, coverSaved };
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.event.all }),
  });
}

/** Invites an event's lead organization. Refreshes after a 409 too: someone may have invited one meanwhile. */
export function useInviteLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      eventId,
      organizationId,
    }: {
      eventId: string;
      organizationId: string;
    }) => eventApi.inviteLead(eventId, { organizationId }),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.event.all }),
  });
}

/** SYSTEM_ADMIN: an event's cover. Shown on the admin, workspace and public event pages, so all refresh. */
export function useCoverChange(eventId: string) {
  const queryClient = useQueryClient();
  const onSuccess = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.event.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.request.all }),
    ]);
  return {
    upload: useMutation({
      mutationFn: (file: File) => eventApi.uploadCover(eventId, file),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: () => eventApi.removeCover(eventId),
      onSuccess,
    }),
  };
}

/** SYSTEM_ADMIN: features an event on the home page hero, or stops featuring it. The admin pages and Home refresh. */
export function useSetFeatured(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (featured: boolean) => eventApi.setFeatured(eventId, featured),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.event.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.request.all }),
      ]),
  });
}

export * from "./dashboard";
