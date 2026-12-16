"use client";

import { Pager } from "@/components/table/pager";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, type AgentActionSource } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { eventHref, groupByEvent } from "../../lib/action-history";
import { HISTORY_PAGE_SIZE, useAgentActions } from "../../queries";
import { ActionRow } from "./action-row";
import { HistoryFilters, type EventFilter } from "./history-filters";

type Props = {
  /** The organization whose workspace this is, for links to its event pages; none for the system admin. */
  orgId?: string;
  /** An event to open on, from a link (?event=). */
  eventId?: string;
};

/**
 * What Sirius carried out after someone approved it (a nudge, a card in chat or a suggestion), newest first and
 * grouped by event, with "General" for changes that belong to none. Read-only: nothing is decided here.
 */
export function ActionHistory({ orgId, eventId }: Props) {
  const [source, setSource] = useState<AgentActionSource>();
  const [event, setEvent] = useState<EventFilter>(eventId);
  const [page, setPage] = useState(1);
  const list = useAgentActions({
    eventId: event,
    source,
    page,
    pageSize: HISTORY_PAGE_SIZE,
  });
  const filtered = source !== undefined || event !== undefined;
  const groups = groupByEvent(list.data?.items ?? []);
  const forbidden = list.error instanceof ApiError && list.error.status === 403;

  return (
    <div className="grid gap-4">
      <HistoryFilters
        source={source}
        onSource={(next) => {
          setSource(next);
          setPage(1);
        }}
        event={event}
        onEvent={(next) => {
          setEvent(next);
          setPage(1);
        }}
        groups={list.data?.groups ?? []}
      />

      {list.isLoading ? (
        <div className="grid gap-3" aria-busy="true">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : list.isError ? (
        <div className="rounded-sm border border-border bg-card px-5 py-10 text-center">
          <p className="text-sm text-muted-foreground">
            {forbidden
              ? "The history is for your organization's coordinators and admins."
              : "Couldn't load the history."}
          </p>
          {!forbidden && (
            <Button
              variant="outline"
              size="sm"
              className="mt-3 rounded-sm"
              onClick={() => list.refetch()}
            >
              Retry
            </Button>
          )}
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-sm border border-dashed border-border px-5 py-10 text-center">
          <p className="text-sm text-muted-foreground">
            {filtered
              ? "Nothing matches these filters."
              : "Nothing yet. When someone approves what Sirius offers, what it did shows here."}
          </p>
          {filtered && (
            <Button
              variant="outline"
              size="sm"
              className="mt-3 rounded-sm"
              onClick={() => {
                setSource(undefined);
                setEvent(undefined);
                setPage(1);
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <div
          className={cn(
            "grid gap-6 transition-opacity",
            list.isPlaceholderData && "opacity-60",
          )}
        >
          {groups.map((group) => (
            <section
              key={group.key}
              aria-labelledby={`history-${group.key}`}
              className="grid gap-2"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3
                  id={`history-${group.key}`}
                  className="min-w-0 font-heading text-xl leading-none font-extrabold text-foreground uppercase"
                >
                  {group.event ? (
                    <Link
                      href={eventHref(group.event.id, orgId)}
                      className="inline-flex max-w-full items-baseline gap-1 underline-offset-4 hover:underline"
                    >
                      <span className="truncate">{group.event.title}</span>
                      <ArrowUpRightIcon
                        className="size-3.5 shrink-0 self-center text-muted-foreground"
                        aria-hidden="true"
                      />
                    </Link>
                  ) : (
                    "General"
                  )}
                </h3>
                {!group.event && (
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                    Not about one event
                  </span>
                )}
              </div>
              <ul className="divide-y divide-border rounded-md border border-border bg-card">
                {group.items.map((action) => (
                  <li key={action.id}>
                    <ActionRow action={action} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {list.data && (
        <Pager
          page={page}
          pageSize={HISTORY_PAGE_SIZE}
          total={list.data.total}
          onPage={setPage}
        />
      )}
    </div>
  );
}
