import {
  membershipApi,
  queryKeys,
  type AddMemberBody,
  type ListMembersParams,
  type Member,
  type UpdateMemberBody,
} from "@/lib/api";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const MEMBERS_PAGE_SIZE = 50;

/** One page of the organization's members, active or former. */
export function useMembers(orgId: string, params: ListMembersParams) {
  return useQuery({
    queryKey: queryKeys.membership.list(orgId, params),
    queryFn: () => membershipApi.listMembers(orgId, params),
    placeholderData: keepPreviousData,
  });
}

/** Refreshes the member list, and the session too when the change was to the viewer's own membership. */
function useMembersChanged(orgId: string, selfAccountId: string | null) {
  const queryClient = useQueryClient();
  return (accountId: string) => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.membership.all(orgId),
    });
    // Your own role or membership is part of /auth/me, which drives the workspace gate and the controls.
    if (accountId === selfAccountId)
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() });
  };
}

/** Adds an existing account by email. */
export function useAddMember(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: AddMemberBody) => membershipApi.addMember(orgId, body),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.membership.all(orgId),
      }),
  });
}

/** Changes a member's role or volunteer capability. */
export function useUpdateMember(orgId: string, selfAccountId: string | null) {
  const changed = useMembersChanged(orgId, selfAccountId);
  return useMutation({
    mutationFn: ({
      member,
      body,
    }: {
      member: Member;
      body: UpdateMemberBody;
    }) => membershipApi.updateMember(orgId, member.id, body),
    onSuccess: (_, { member }) => changed(member.accountId),
  });
}

/** Ends a membership; the member moves to the former list. */
export function useDeactivateMember(
  orgId: string,
  selfAccountId: string | null,
) {
  const changed = useMembersChanged(orgId, selfAccountId);
  return useMutation({
    mutationFn: (member: Member) =>
      membershipApi.deactivateMember(orgId, member.id),
    onSuccess: (_, member) => changed(member.accountId),
  });
}
