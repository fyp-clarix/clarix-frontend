import { authApi } from "@/lib/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";

/**
 * The signed-in account's profile picture. It appears in many cached lists (members, accounts, event
 * leads, requests), so a change refreshes everything rather than chasing each key.
 */
export function useAvatarChange() {
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries();
  return {
    upload: useMutation({
      mutationFn: (file: File) => authApi.uploadAvatar(file),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: () => authApi.removeAvatar(),
      onSuccess,
    }),
  };
}
