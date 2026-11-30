import { api } from "../../client";
import { unwrap } from "../../errors";
import type { ListNotificationsParams, NotificationPage, UnreadCount } from "./types";

// NotificationModule: NotificationController (/notifications). The signed-in account's own notifications, newest first.

export async function listNotifications({ unread, page = 1, pageSize = 20 }: ListNotificationsParams = {}): Promise<NotificationPage> {
  const query = { limit: pageSize, offset: (page - 1) * pageSize, unread: unread ? ("true" as const) : undefined };
  return unwrap(await api.GET("/api/v1/notifications", { params: { query } })) as NotificationPage;
}

export async function getUnreadCount(): Promise<UnreadCount> {
  return unwrap(await api.GET("/api/v1/notifications/unread-count"));
}

/** Reading one already read changes nothing; another account's is a 404. */
export async function markRead(notificationId: string): Promise<void> {
  unwrap(await api.POST("/api/v1/notifications/{notificationId}/read", { params: { path: { notificationId } } }));
}

export async function markAllRead(): Promise<void> {
  unwrap(await api.POST("/api/v1/notifications/read-all"));
}
