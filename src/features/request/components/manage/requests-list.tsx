"use client";

import { Pager } from "@/components/table/pager";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusLabel } from "@/features/event/components/status-label";
import type { RequestList } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { plural } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { ArrowRightIcon, MapPinIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { REQUEST_STATUS } from "../../constants";
import { hasNeed } from "../../lib/progress";

type RequestsListProps = {
  data: RequestList | undefined;
  isLoading: boolean;
  isError: boolean;
  isPlaceholderData: boolean;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  onRetry: () => void;
  empty: ReactNode;
  /** Extra marks beside a request's status, such as its urgency. */
  badge?: (request: RequestList["items"][number]) => ReactNode;
};

/** Requests as cards linking to each one's page. Used by My requests and the workspace's Requests. */
export function RequestsList({
  data,
  isLoading,
  isError,
  isPlaceholderData,
  page,
  pageSize,
  onPage,
  onRetry,
  empty,
  badge,
}: RequestsListProps) {
  if (isLoading) {
    return (
      <div className="grid gap-3" aria-busy="true">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="rounded-sm border border-border bg-card px-5 py-14 text-center">
        <p className="text-sm text-muted-foreground">
          Couldn&apos;t load requests.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-3 rounded-sm"
          onClick={onRetry}
        >
          Retry
        </Button>
      </div>
    );
  }
  if (!data?.items.length)
    return (
      <div className="rounded-sm border border-dashed border-border px-5 py-12 text-center text-sm text-muted-foreground">
        {empty}
      </div>
    );

  return (
    <div className="grid gap-4">
      <ul
        className={cn(
          "grid gap-3 transition-opacity",
          isPlaceholderData && "opacity-60",
        )}
        aria-busy={isPlaceholderData}
      >
        {data.items.map((request) => {
          const inNeed = request.items.filter(
            (item) => item.status === "OPEN" && hasNeed(item.progress),
          ).length;
          return (
            <li key={request.id}>
              <Link
                href={`/requests/${request.id}`}
                className="group grid gap-1.5 rounded-sm border border-border bg-card p-4 transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <span className="truncate font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                    {request.event?.title ?? "Appeal"}
                  </span>
                  <span className="flex items-center gap-2">
                    {badge?.(request)}
                    <StatusLabel status={REQUEST_STATUS[request.status]} />
                  </span>
                </div>
                <span className="flex items-center justify-between gap-3">
                  <span className="font-heading text-xl leading-tight font-extrabold text-foreground uppercase">
                    {request.title}
                  </span>
                  <ArrowRightIcon
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <MapPinIcon className="size-3.5" aria-hidden="true" />
                    {request.location.name}
                  </span>
                  <span>
                    {plural(request.items.length, "item")}
                    {inNeed > 0 && ` · ${inNeed} still in need`}
                  </span>
                  <span className="font-mono tabular-nums">
                    {dateFormat.format(new Date(request.createdAt))}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Pager
        page={page}
        pageSize={pageSize}
        total={data.total}
        onPage={onPage}
      />
    </div>
  );
}
