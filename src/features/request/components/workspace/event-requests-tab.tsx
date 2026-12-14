"use client";

import { usePageContext } from "@/hooks/use-page-context";
import { Pager } from "@/components/table/pager";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UrgencyPopover } from "@/features/agent/components/urgency/urgency-badge";
import { AllocateItemButton } from "@/features/mission/components/allocation/allocate-item-button";
import type { PublicRequest, UrgencyScore } from "@/lib/api";
import { dateFormat, requestRef } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CheckIcon, LightbulbIcon, MapPinIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useEventUrgencyScores, usePublicEvent } from "../../queries";
import { RequestModal } from "../public/request-modal";

type EventRequestsTabProps = {
  eventId: string;
  orgId: string;
  /** The lead's lead coordinators: may override a score and allocate from the request window. */
  canOverride: boolean;
  /** The lead organization, when the viewer may allocate from the request window. */
  allocatorOrg?: string;
  /** The allocator is a participant: only its own stock is offered (2026-12-14). */
  ownStockOnly?: boolean;
  showSuggestions: boolean;
};

/** Requests shown per page (2026-12-14: at most five, so the most urgent fit without scrolling). */
const PAGE_SIZE = 5;

/**
 * Workspace → Events → one event → Requests: every request in the event, the most urgent first (scored by the triage
 * agent, or set by a person). A row opens the request window here, not the public page.
 */
export function EventRequestsTab({
  eventId,
  orgId,
  canOverride,
  allocatorOrg,
  ownStockOnly,
  showSuggestions,
}: EventRequestsTabProps) {
  const needs = usePublicEvent(eventId);
  const urgency = useEventUrgencyScores(eventId);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const openedRequest = needs.data?.requests.find((r) => r.id === openedId);
  usePageContext(
    openedRequest
      ? {
          entities: [
            {
              kind: "request",
              id: openedRequest.id,
              label: openedRequest.title,
            },
          ],
        }
      : null,
  );

  if (needs.isLoading)
    return (
      <div className="grid gap-2" aria-busy="true">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  if (!needs.data)
    return (
      <p className="rounded-sm border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        Couldn&apos;t load this event&apos;s requests.
      </p>
    );

  const scores = new Map((urgency.data ?? []).map((u) => [u.requestId, u]));
  const rows = sortByUrgency(needs.data.requests, scores);
  const opened = needs.data.requests.find((r) => r.id === openedId) ?? null;
  // Clamp rather than reset, so a request arriving live does not throw the viewer back to page one.
  const lastPage = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, lastPage);
  const pageRows = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {rows.length} {rows.length === 1 ? "request" : "requests"}, the most
          urgent first
        </p>
        {showSuggestions && (
          <Link
            href={`/organizations/${orgId}/workspace/suggestions?event=${eventId}`}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "rounded-sm",
            )}
          >
            <LightbulbIcon aria-hidden="true" />
            Suggestions
          </Link>
        )}
      </div>

      {!rows.length ? (
        <p className="rounded-sm border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          No requests in this event yet.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-sm border border-border bg-card">
          {pageRows.map((request) => (
            <RequestRow
              key={request.id}
              request={request}
              score={scores.get(request.id)}
              canOverride={canOverride}
              onOpen={() => setOpenedId(request.id)}
            />
          ))}
        </ul>
      )}
      {rows.length > PAGE_SIZE && (
        <Pager
          page={current}
          pageSize={PAGE_SIZE}
          total={rows.length}
          onPage={setPage}
        />
      )}

      <RequestModal
        request={opened}
        eventStatus={needs.data.event.status}
        onClose={() => setOpenedId(null)}
        itemAction={
          allocatorOrg && opened
            ? (item) => (
                <AllocateItemButton
                  orgId={allocatorOrg}
                  ownStockOnly={ownStockOnly}
                  eventId={eventId}
                  item={item}
                  requestTitle={opened.title}
                  place={opened.location.area ?? opened.location.name}
                />
              )
            : undefined
        }
      />
    </div>
  );
}

/** Scored requests by score, highest first; then unscored open ones, newest first; requests already met last. */
function sortByUrgency(
  requests: PublicRequest[],
  scores: Map<string, UrgencyScore>,
) {
  const rank = (r: PublicRequest) =>
    r.status === "TARGET_MET" ? 2 : scores.has(r.id) ? 0 : 1;
  return requests.toSorted(
    (a, b) =>
      rank(a) - rank(b) ||
      (scores.get(b.id)?.score ?? 0) - (scores.get(a.id)?.score ?? 0) ||
      b.createdAt.localeCompare(a.createdAt),
  );
}

function RequestRow({
  request,
  score,
  canOverride,
  onOpen,
}: {
  request: PublicRequest;
  score: UrgencyScore | undefined;
  canOverride: boolean;
  onOpen: () => void;
}) {
  const items = request.items.filter((i) => i.status !== "CLOSED");
  const open = items.filter((i) => i.status === "OPEN").length;
  const met = request.status === "TARGET_MET";

  return (
    <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 px-4 py-3 transition-colors hover:bg-muted/40">
      <div className="pt-0.5">
        {score ? (
          <UrgencyPopover entry={score} canOverride={canOverride} />
        ) : met ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
            <CheckIcon className="size-3" aria-hidden="true" />
            Met
          </span>
        ) : (
          <span
            className="inline-flex rounded-full border border-dashed border-border px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
            title="Not scored yet"
          >
            —
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={onOpen}
        className="grid min-w-0 gap-1 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="flex min-w-0 items-baseline justify-between gap-3">
          <span className="flex min-w-0 items-baseline gap-2">
            <span
              className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums"
              title={`Request ID ${request.id}`}
            >
              {requestRef(request.id)}
            </span>
            <span className="truncate text-sm font-semibold text-foreground underline-offset-4 hover:underline">
              {request.title}
            </span>
          </span>
          <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
            {dateFormat.format(new Date(request.createdAt))}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MapPinIcon className="size-3" aria-hidden="true" />
            {request.location.area ?? request.location.name}
          </span>
          <span>
            {met
              ? "Target met"
              : `${open} of ${items.length} ${items.length === 1 ? "item" : "items"} open`}
          </span>
          {score?.overrideScore !== null &&
            score?.overrideScore !== undefined && (
              <span className="font-mono text-[10.5px] tracking-wide uppercase">
                Set by a person
              </span>
            )}
        </span>
        {score?.explanation && (
          <span className="line-clamp-1 text-xs text-muted-foreground">
            {score.explanation}
          </span>
        )}
      </button>
    </li>
  );
}
