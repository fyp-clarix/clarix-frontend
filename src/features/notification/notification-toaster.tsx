"use client";

import { onLive, type NotificationPush } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { NotificationIcon } from "./components/notification-icon";
import { useReader } from "./hooks/use-reader";
import { describe } from "./lib/copy";

// The app's own toast, made taller for a notification: its icon tile, the message in two lines at most, and View.
const LOOK = {
  toast: "cn-toast min-h-22 items-start! gap-3.5! py-4.5! pr-4!",
  icon: "size-9! m-0! [&>span]:size-9",
  content: "gap-1!",
  title: "text-[14.5px]! leading-snug! font-medium! line-clamp-2",
  description: "font-mono text-[11px]! tracking-[0.12em] uppercase",
  actionButton: "self-center! h-8! px-3! rounded-sm!",
};

/** Every new notification also shows as a toast while the app is open. Replays after a reconnect, and ones already read elsewhere, don't. */
export function NotificationToaster() {
  const reader = useReader();
  const router = useRouter();
  const { orgId, isAdmin } = reader;

  useEffect(
    () =>
      onLive("notification", ({ data }) => {
        const { notification, unreadCount } = data as NotificationPush;
        if (unreadCount === null || notification.readAt) return;
        const action = notification.kind === "ACTION";
        const d = describe(notification, { orgId, isAdmin });
        toast(d.title, {
          description: action ? "Needs action" : "Notification",
          icon: (
            <NotificationIcon
              name={d.icon}
              action={action}
              className="size-9"
            />
          ),
          action: { label: "View", onClick: () => router.push(d.href) },
          duration: action ? 9000 : 6000,
          classNames: LOOK,
        });
      }),
    [orgId, isAdmin, router],
  );

  return null;
}
