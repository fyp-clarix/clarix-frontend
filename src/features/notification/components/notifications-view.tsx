"use client";

import { Pager } from "@/components/table/pager";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AppNotification } from "@/lib/api";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useState } from "react";
import { useReader } from "../hooks/use-reader";
import { dayLabel, describe, timeAgo } from "../lib/copy";
import { useMarkAllRead, useMarkRead, useNotifications } from "../queries";
import { NotificationIcon } from "./notification-icon";

const PAGE_SIZE = 20;

/** /notifications: everything the account was told, newest first, grouped by day. */
export function NotificationsView() {
  const reader = useReader();
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());
  const list = useNotifications({
    unread: tab === "unread",
    page,
    pageSize: PAGE_SIZE,
  });
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const items = list.data?.items ?? [];
  const unread = list.data?.unreadCount ?? 0;

  const days: { day: string; items: AppNotification[] }[] = [];
  for (const n of items) {
    const day = dayLabel(n.createdAt, now);
    const last = days.at(-1);
    if (last?.day === day) last.items.push(n);
    else days.push({ day, items: [n] });
  }

  return (
    <main className="mx-auto grid w-full max-w-3xl flex-1 content-start gap-6 px-5 pt-26 pb-16">
      <div className="flex flex-wrap items-end gap-4">
        <h1 className="mr-auto font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
          Notifications
        </h1>
        <Button
          variant="outline"
          className="rounded-sm"
          disabled={!unread || markAll.isPending}
          onClick={() => markAll.mutate()}
        >
          Mark all read
        </Button>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as "all" | "unread");
          setPage(1);
        }}
      >
        <TabsList variant="line">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">
            Unread
            {unread > 0 && (
              <span className="ml-1.5 font-mono text-xs text-primary">
                {unread}
              </span>
            )}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {list.isPending ? (
        <div className="grid gap-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-sm bg-muted" />
          ))}
        </div>
      ) : list.isError ? (
        <div className="rounded-sm border border-border p-6 text-sm">
          Couldn&apos;t load notifications.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => list.refetch()}
          >
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-sm border border-dashed border-border p-8 text-center">
          <p className="font-semibold">You&apos;re all caught up.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            New requests, offers and updates show here.
          </p>
        </div>
      ) : (
        <div className="grid gap-5">
          {days.map((g) => (
            <section key={g.day} aria-label={g.day} className="grid gap-2">
              <h2 className="font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
                {g.day}
              </h2>
              <ul className="overflow-hidden rounded-sm border border-border bg-card">
                {g.items.map((n) => {
                  const d = describe(n, reader);
                  const isAction = n.kind === "ACTION";
                  return (
                    <li
                      key={n.id}
                      className="border-t border-border first:border-t-0"
                    >
                      <Link
                        href={d.href}
                        onClick={() => !n.readAt && markRead.mutate(n.id)}
                        className="flex items-start gap-3 px-4 py-3.5 no-underline transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      >
                        <span
                          className={cn(
                            "mt-3 size-2 shrink-0 rounded-full",
                            n.readAt ? "bg-transparent" : "bg-primary",
                          )}
                          aria-hidden="true"
                        />
                        <NotificationIcon name={d.icon} action={isAction} />
                        <span className="grid min-w-0 flex-1 gap-0.5">
                          <span
                            className={cn(
                              "text-sm",
                              n.readAt
                                ? "text-foreground/85"
                                : "font-semibold text-foreground",
                            )}
                          >
                            {d.title}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {timeAgo(n.createdAt, now)}
                            {!n.readAt && (
                              <span className="sr-only"> · unread</span>
                            )}
                          </span>
                        </span>
                        {isAction && (
                          <span className="hidden shrink-0 rounded-full border border-primary/60 px-2 text-xs text-primary sm:inline">
                            Needs action
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <Pager
            page={page}
            pageSize={PAGE_SIZE}
            total={list.data?.total ?? 0}
            onPage={setPage}
          />
        </div>
      )}
    </main>
  );
}
