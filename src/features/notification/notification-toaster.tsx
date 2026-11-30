"use client";

import { onLive, type NotificationPush } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { useReader } from "./hooks/use-reader";
import { describe } from "./lib/copy";

/** A new notification that needs action also shows as a toast. Replays after a reconnect don't. */
export function NotificationToaster() {
  const reader = useReader();
  const router = useRouter();
  const { orgId, isAdmin } = reader;

  useEffect(
    () =>
      onLive("notification", ({ data }) => {
        const { notification, unreadCount } = data as NotificationPush;
        if (unreadCount === null || notification.kind !== "ACTION" || notification.readAt) return;
        const d = describe(notification, { orgId, isAdmin });
        toast(d.title, { description: "Needs action", action: { label: "View", onClick: () => router.push(d.href) }, duration: 8000 });
      }),
    [orgId, isAdmin, router],
  );

  return null;
}
