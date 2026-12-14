"use client";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { AppNotification } from "@/lib/api";
import { cn } from "@/lib/utils";
import { BellIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useReader } from "../hooks/use-reader";
import { describe, timeAgo } from "../lib/copy";
import {
  useMarkAllRead,
  useMarkRead,
  useNotifications,
  useUnreadCount,
} from "../queries";

const POPOVER_SIZE = 8;

/** The nav's bell: the unread count, and the latest few split into what needs action and updates. */
export function NotificationBell() {
  const reader = useReader();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const count = useUnreadCount(reader.signedIn).data?.unreadCount ?? 0;
  const list = useNotifications(
    { pageSize: POPOVER_SIZE },
    reader.signedIn && open,
  );
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const items = list.data?.items ?? [];
  const action = items.filter((n) => n.kind === "ACTION");
  const info = items.filter((n) => n.kind !== "ACTION");

  function follow(n: AppNotification, href: string) {
    if (!n.readAt) markRead.mutate(n.id);
    setOpen(false);
    router.push(href);
  }

  const group = (title: string, rows: AppNotification[], accent: boolean) =>
    rows.length > 0 && (
      <div className="grid">
        <p
          className={cn(
            "border-t border-border px-4 pt-2.5 pb-1 font-mono text-[10.5px] tracking-[0.12em] uppercase",
            accent ? "text-primary" : "text-muted-foreground",
          )}
        >
          {title}
          {accent && ` · ${rows.length}`}
        </p>
        {rows.map((n) => {
          const d = describe(n, reader);
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => follow(n, d.href)}
              className="flex gap-2.5 px-4 py-2 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span
                className={cn(
                  "mt-1.5 size-2 shrink-0 rounded-full",
                  n.readAt ? "bg-transparent" : "bg-primary",
                )}
                aria-hidden="true"
              />
              <span className="grid min-w-0 gap-0.5">
                <span
                  className={cn(
                    "text-[13px] leading-snug",
                    n.readAt
                      ? "text-foreground/85"
                      : "font-semibold text-foreground",
                  )}
                >
                  {d.title}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {timeAgo(n.createdAt, now)}
                  {!n.readAt && <span className="sr-only"> · unread</span>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    );

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setNow(Date.now());
      }}
    >
      <PopoverTrigger
        aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
        className={cn(
          "relative inline-flex size-9 items-center justify-center rounded-full border text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          count ? "border-primary/60" : "border-border",
        )}
      >
        <BellIcon className="size-4" aria-hidden="true" />
        {count > 0 && (
          <span className="absolute -top-1 -right-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold text-primary-foreground tabular-nums">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[min(400px,calc(100vw-24px))] gap-0 overflow-hidden p-0"
      >
        <div className="flex items-center px-4 py-3">
          <p className="mr-auto text-sm font-semibold">Notifications</p>
          {count > 0 && (
            <button
              type="button"
              onClick={() => markAll.mutate()}
              disabled={markAll.isPending}
              className="text-[13px] text-primary hover:underline disabled:opacity-60"
            >
              Mark all read
            </button>
          )}
        </div>
        <div className="max-h-[min(460px,65vh)] overflow-y-auto">
          {list.isPending ? (
            <p className="border-t border-border px-4 py-6 text-center text-sm text-muted-foreground">
              Loading…
            </p>
          ) : list.isError ? (
            <p className="border-t border-border px-4 py-6 text-center text-sm text-muted-foreground">
              Couldn&apos;t load notifications.
            </p>
          ) : items.length === 0 ? (
            <p className="border-t border-border px-4 py-6 text-center text-sm text-muted-foreground">
              You&apos;re all caught up.
            </p>
          ) : (
            <>
              {group("Needs action", action, true)}
              {group("Updates", info, false)}
            </>
          )}
        </div>
        <Link
          href="/notifications"
          onClick={() => setOpen(false)}
          className="block border-t border-border px-4 py-3 text-center text-[13px] font-medium hover:bg-muted/60"
        >
          See all notifications
        </Link>
      </PopoverContent>
    </Popover>
  );
}
