"use client";

import { Skeleton } from "@/components/ui/skeleton";
import type { Recommendation } from "@/lib/api";
import { ArrowRightIcon, LightbulbIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useSuggestionRefresh } from "../../hooks/use-suggestion-refresh";
import { priorityScore } from "../../lib/priority";
import { useRecommendations } from "../../queries";
import { SuggestionDialog } from "./suggestion-dialog";
import { SuggestionRow } from "./suggestion-row";

const SHOWN = 3;

/**
 * Dashboard: the three most pressing pending suggestions, each one line with its kind's icon and its priority's
 * colour. A row opens the full card (reasoning and decision) in a window; "View all" goes to the Suggestions page.
 */
export function SuggestionsPreview({
  orgId,
  now,
  viewAllHref,
  title = "Suggestions",
}: {
  orgId?: string;
  now: number;
  viewAllHref?: string;
  title?: string;
}) {
  useSuggestionRefresh();
  const list = useRecommendations({ status: "PENDING", pageSize: 50 });
  const [open, setOpen] = useState<Recommendation | null>(null);
  const items = [...(list.data?.items ?? [])]
    .sort(
      (a, b) =>
        priorityScore(b).score - priorityScore(a).score ||
        b.createdAt.localeCompare(a.createdAt),
    )
    .slice(0, SHOWN);
  const total = list.data?.total ?? 0;
  // Re-read the opened one from the list so a decision made in the window shows there too.
  const current = open
    ? (list.data?.items.find((r) => r.id === open.id) ?? open)
    : null;

  return (
    <section
      aria-labelledby="dash-suggestions"
      className="flex flex-col gap-3 rounded-md border border-border bg-card p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="dash-suggestions"
          className="flex items-center gap-2 font-heading text-xl leading-none font-extrabold uppercase"
        >
          <LightbulbIcon className="size-4.5 text-primary" aria-hidden="true" />
          {title}
          {total > 0 && (
            <span className="rounded-full bg-primary px-2 py-0.5 font-mono text-[11px] font-semibold text-primary-foreground tabular-nums">
              {total}
            </span>
          )}
        </h2>
        <Link
          href={viewAllHref ?? `/organizations/${orgId}/workspace/suggestions`}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-primary underline-offset-2 hover:underline"
        >
          View all <ArrowRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {list.isLoading ? (
        <div className="grid gap-2" aria-busy="true">
          {Array.from({ length: SHOWN }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : list.isError ? (
        <p className="text-sm text-muted-foreground">
          Couldn&apos;t load suggestions.
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-sm border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          Nothing waiting. New suggestions from the agents appear here.
        </p>
      ) : (
        <ul className="grid gap-2">
          {items.map((r) => (
            <li key={r.id}>
              <SuggestionRow
                suggestion={r}
                now={now}
                onOpen={() => setOpen(r)}
              />
            </li>
          ))}
        </ul>
      )}

      <SuggestionDialog
        suggestion={current}
        orgId={orgId}
        onClose={() => setOpen(null)}
      />
    </section>
  );
}
