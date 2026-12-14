import {
  notificationApi,
  queryKeys,
  type ListNotificationsParams,
} from "@/lib/api";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

// Live pushes (features/live) keep these current; nothing polls.

export function useUnreadCount(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.notification.unreadCount(),
    queryFn: notificationApi.getUnreadCount,
    enabled,
    staleTime: 60_000,
  });
}

export function useNotifications(
  params: ListNotificationsParams,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.notification.list(params),
    queryFn: () => notificationApi.listNotifications(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: notificationApi.markRead,
    onSettled: () =>
      client.invalidateQueries({ queryKey: queryKeys.notification.all }),
  });
}

export function useMarkAllRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: notificationApi.markAllRead,
    onSettled: () =>
      client.invalidateQueries({ queryKey: queryKeys.notification.all }),
  });
}
