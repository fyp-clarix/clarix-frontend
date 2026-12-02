"use client";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { timeAgo } from "@/lib/format";
import type { Recommendation } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ArrowRightIcon, LightbulbIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SUGGESTION_KIND } from "../../constants";
import { useSuggestionRefresh } from "../../hooks/use-suggestion-refresh";
import { PRIORITY_LABEL, priorityScore, priorityTone, suggestionHeadline } from "../../lib/priority";
import { useRecommendations } from "../../queries";
import { SuggestionCard } from "./suggestion-card";
import { SuggestionIcon, TONE_BAR } from "./suggestion-icon";

const SHOWN = 3;

/**
 * Dashboard: the three most pressing pending suggestions, each one line with its kind's icon and its priority's
 * colour. A row opens the full card (reasoning and decision) in a window; "View all" goes to the Suggestions page.
 */
export function SuggestionsPreview({ orgId, now, viewAllHref, title = "Suggestions" }: { orgId?: string; now: number; viewAllHref?: string; title?: string }) {
  useSuggestionRefresh();
  const list = useRecommendations({ status: "PENDING", pageSize: 50 });
  const [open, setOpen] = useState<Recommendation | null>(null);
  const items = [...(list.data?.items ?? [])]
    .sort((a, b) => priorityScore(b).score - priorityScore(a).score || b.createdAt.localeCompare(a.createdAt))
    .slice(0, SHOWN);
  const total = list.data?.total ?? 0;
  // Re-read the opened one from the list so a decision made in the window shows there too.
  const current = open ? (list.data?.items.find((r) => r.id === open.id) ?? open) : null;

  return (
    <section aria-labelledby="dash-suggestions" className="flex flex-col gap-3 rounded-md border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="dash-suggestions" className="flex items-center gap-2 font-heading text-xl leading-none font-extrabold uppercase">
          <LightbulbIcon className="size-4.5 text-primary" aria-hidden="true" />
          {title}
          {total > 0 && <span className="rounded-full bg-primary px-2 py-0.5 font-mono text-[11px] font-semibold text-primary-foreground tabular-nums">{total}</span>}
        </h2>
        <Link href={viewAllHref ?? `/organizations/${orgId}/workspace/suggestions`} className="inline-flex items-center gap-1 text-[13px] font-medium text-primary underline-offset-2 hover:underline">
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
        <p className="text-sm text-muted-foreground">Couldn&apos;t load suggestions.</p>
      ) : items.length === 0 ? (
        <p className="rounded-sm border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">Nothing waiting. New suggestions from the agents appear here.</p>
      ) : (
        <ul className="grid gap-2">
          {items.map((r) => {
            const tone = priorityTone(r);
            const { title, detail } = suggestionHeadline(r);
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setOpen(r)}
                  aria-haspopup="dialog"
                  className="group relative flex w-full items-center gap-3 overflow-hidden rounded-sm border border-border bg-background py-2.5 pr-3 pl-4 text-left transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span className={cn("absolute inset-y-0 left-0 w-1", TONE_BAR[tone])} aria-hidden="true" />
                  <SuggestionIcon suggestion={r} tone={tone} />
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="truncate text-[14px] font-semibold">{title}</span>
                    <span className="truncate text-[12px] text-muted-foreground">
                      {SUGGESTION_KIND[r.type] ?? "Suggestion"}
                      {detail && ` · ${detail}`}
                    </span>
                  </span>
                  <span className="grid shrink-0 justify-items-end gap-0.5">
                    <span className="font-mono text-[10.5px] tracking-wide uppercase">
                      <span className="sr-only">{PRIORITY_LABEL[tone]}, </span>
                      {priorityScore(r).scored ? `Urgency ${Math.round(priorityScore(r).score)}` : PRIORITY_LABEL[tone].split(" ")[0]}
                    </span>
                    <span className="font-mono text-[10.5px] text-muted-foreground">{now ? timeAgo(r.createdAt, now) : ""}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={current !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent showCloseButton={false} className="z-70 max-h-[calc(100dvh-3rem)] gap-4 overflow-y-auto rounded-md p-6 sm:max-w-2xl">
          {current && (
            <>
              <div className="flex items-start gap-3">
                <SuggestionIcon suggestion={current} tone={priorityTone(current)} />
                <div className="grid min-w-0 flex-1 gap-1">
                  <DialogTitle className="font-heading text-2xl leading-none font-extrabold uppercase">{suggestionHeadline(current).title}</DialogTitle>
                  <p className="text-[13px] text-muted-foreground">
                    {PRIORITY_LABEL[priorityTone(current)]}
                    {suggestionHeadline(current).detail && ` · ${suggestionHeadline(current).detail}`}
                  </p>
                </div>
                <button type="button" aria-label="Close" onClick={() => setOpen(null)} className="grid size-8 place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground">
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
              </div>
              <SuggestionCard suggestion={current} orgId={orgId} showIcon={false} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
