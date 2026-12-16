"use client";

import { Pager } from "@/components/table/pager";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { RecommendationStatus, RecommendationType } from "@/lib/api";
import { cn } from "@/lib/utils";
import { RefreshCwIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { STATUS_TABS, SUGGESTION_STATUS } from "../../constants";
import { useFreshSuggestions } from "../../hooks/use-fresh-suggestions";
import { useSuggestionRefresh } from "../../hooks/use-suggestion-refresh";
import { SUGGESTIONS_PAGE_SIZE, useRecommendations } from "../../queries";
import { SuggestionCard } from "./suggestion-card";

type Props = {
  /** The reviewing organization, for links into its workspace; none for the system admin. */
  orgId?: string;
  eventId?: string;
  /** Only these kinds, e.g. volunteer suggestions on the Missions page. */
  types?: readonly RecommendationType[];
  /** A suggestion to scroll to and outline, from a notification link. */
  focus?: string | null;
  /** Hide the status tabs and show pending ones only. */
  pendingOnly?: boolean;
  empty?: string;
};

/** Suggestions with status tabs (Pending, Approved, Rejected, Out of date), newest first. */
export function SuggestionsList({
  orgId,
  eventId,
  types,
  focus,
  pendingOnly = false,
  empty = "Nothing here.",
}: Props) {
  const [status, setStatus] = useState<RecommendationStatus>("PENDING");
  const [page, setPage] = useState(1);
  useSuggestionRefresh();
  const fresh = useFreshSuggestions(eventId);
  const list = useRecommendations({
    status: pendingOnly ? "PENDING" : status,
    eventId,
    page,
    pageSize: SUGGESTIONS_PAGE_SIZE,
  });
  // The backend filters by status and event only; a kind filter narrows the page here.
  const items = (list.data?.items ?? []).filter(
    (r) => !types || types.includes(r.type),
  );

  useEffect(() => {
    if (focus && items.some((r) => r.id === focus))
      document
        .getElementById(`suggestion-${focus}`)
        ?.scrollIntoView({ block: "center" });
  }, [focus, items]);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <p
          className="font-mono text-[11px] text-muted-foreground"
          role="status"
        >
          {fresh.refreshing
            ? "Working out what fits right now…"
            : "Worked out when you opened this list."}
        </p>
        <Button
          variant="outline"
          size="sm"
          className="rounded-sm"
          disabled={fresh.refreshing}
          onClick={() => void fresh.refresh()}
        >
          <RefreshCwIcon
            className={cn(fresh.refreshing && "motion-safe:animate-spin")}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>
      {!pendingOnly && (
        <div
          role="tablist"
          aria-label="Suggestion status"
          className="flex flex-wrap gap-1.5"
        >
          {STATUS_TABS.map((s) => (
            <button
              key={s}
              role="tab"
              type="button"
              aria-selected={status === s}
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3 py-1 font-mono text-[11px] tracking-[0.1em] uppercase transition-colors",
                status === s
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground",
              )}
            >
              {SUGGESTION_STATUS[s]}
            </button>
          ))}
        </div>
      )}

      {list.isLoading ? (
        <div className="grid gap-3" aria-busy="true">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : list.isError ? (
        <div className="rounded-sm border border-border bg-card px-5 py-10 text-center">
          <p className="text-sm text-muted-foreground">
            Couldn&apos;t load suggestions.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3 rounded-sm"
            onClick={() => list.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-sm border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
          {empty}
        </p>
      ) : (
        <ul
          className={cn(
            "grid gap-3 transition-opacity",
            list.isPlaceholderData && "opacity-60",
          )}
        >
          {items.map((r) => (
            <li key={r.id}>
              <SuggestionCard
                suggestion={r}
                orgId={orgId}
                focused={r.id === focus}
              />
            </li>
          ))}
        </ul>
      )}
      {list.data && (
        <Pager
          page={page}
          pageSize={SUGGESTIONS_PAGE_SIZE}
          total={list.data.total}
          onPage={setPage}
        />
      )}
    </div>
  );
}
