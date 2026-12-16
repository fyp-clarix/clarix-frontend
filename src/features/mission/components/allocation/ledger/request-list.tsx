"use client";

import { requestRef } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ChevronLeftIcon, ChevronRightIcon, MapPinIcon } from "lucide-react";
import { useRef, useState } from "react";
import {
  hasWaiting,
  requestCoverage,
  type RequestGroup,
} from "../../../lib/allocation-board";

// Requests on one page of the list.
const PAGE = 6;

type RequestListProps = {
  groups: RequestGroup[];
  selectedId: string | null;
  onSelect: (requestId: string) => void;
  /** Urgency score by request id. */
  scores: ReadonlyMap<string, number>;
  className?: string;
};

/**
 * The event's requests, one compact row each: urgency, ID, title, place and how far it is covered. Picking one shows
 * its items beside the list. Six to a page; up and down move the pick, across pages too.
 */
export function RequestList({
  groups,
  selectedId,
  onSelect,
  scores,
  className,
}: RequestListProps) {
  const list = useRef<HTMLUListElement>(null);
  const at = groups.findIndex((g) => g.request.id === selectedId);
  // The page follows the pick (a linked proposal, the map, the arrow keys); the pager moves it freely.
  const [page, setPage] = useState(at < 0 ? 0 : Math.floor(at / PAGE));
  const [seen, setSeen] = useState(selectedId);
  if (seen !== selectedId) {
    setSeen(selectedId);
    if (at >= 0) setPage(Math.floor(at / PAGE));
  }
  const pages = Math.ceil(groups.length / PAGE);
  const current = Math.min(page, Math.max(0, pages - 1));
  const visible = groups.slice(current * PAGE, (current + 1) * PAGE);

  const move = (by: number) => {
    const next = groups[Math.min(groups.length - 1, Math.max(0, at + by))];
    if (!next) return;
    onSelect(next.request.id);
    // After the render, since the next request may be on another page.
    requestAnimationFrame(() =>
      list.current
        ?.querySelector<HTMLElement>(`[data-request="${next.request.id}"]`)
        ?.focus(),
    );
  };

  if (!groups.length)
    return (
      <p
        className={cn(
          "rounded-sm border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground",
          className,
        )}
      >
        No request matches.
      </p>
    );

  return (
    <div className={cn("grid content-start gap-2", className)}>
      <ul
        ref={list}
        aria-label="Requests"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            move(1);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            move(-1);
          }
        }}
        className="divide-y divide-border/70 overflow-hidden rounded-sm border border-border bg-card"
      >
        {visible.map((group) => {
          const { request, rows } = group;
          const picked = request.id === selectedId;
          const coverage = requestCoverage(group);
          const score = scores.get(request.id);
          const done = !rows.length || coverage >= 1;
          return (
            <li key={request.id}>
              <button
                type="button"
                data-request={request.id}
                aria-current={picked}
                onClick={() => onSelect(request.id)}
                className={cn(
                  "grid w-full grid-cols-[2rem_minmax(0,1fr)] gap-x-2.5 border-l-[3px] border-l-transparent px-3 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                  picked && "border-l-foreground bg-muted",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 grid h-6 place-items-center rounded-sm font-mono text-[11px] font-semibold tabular-nums",
                    score === undefined
                      ? "border border-dashed border-border text-muted-foreground"
                      : score >= 70
                        ? "bg-destructive/15 text-destructive"
                        : score >= 40
                          ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          : "bg-muted text-muted-foreground",
                  )}
                  title={
                    score === undefined
                      ? "Not scored yet"
                      : `Urgency ${Math.round(score)} of 100`
                  }
                >
                  {score === undefined ? "—" : Math.round(score)}
                </span>
                <span className="grid min-w-0 gap-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[10.5px] text-muted-foreground tabular-nums">
                      {requestRef(request.id)}
                    </span>
                    <span className="flex items-center gap-1.5 font-mono text-[11px] text-foreground tabular-nums">
                      {hasWaiting(group) && (
                        <span
                          className="size-2 rounded-full bg-destructive"
                          role="img"
                          aria-label="A proposal is waiting for an answer"
                        />
                      )}
                      {rows.length ? `${Math.round(coverage * 100)}%` : "—"}
                    </span>
                  </span>
                  <span className="line-clamp-2 text-[13px] leading-snug font-medium text-foreground">
                    {request.title}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="inline-flex min-w-0 flex-1 items-center gap-1 text-[11px] text-muted-foreground">
                      <MapPinIcon
                        className="size-3 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {request.location.area ?? request.location.name}
                      </span>
                    </span>
                    <span
                      className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-border"
                      aria-hidden="true"
                    >
                      <span
                        className={cn(
                          "block h-full rounded-full",
                          done ? "bg-muted-foreground/60" : "bg-foreground/75",
                        )}
                        style={{ width: `${coverage * 100}%` }}
                      />
                    </span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {pages > 1 && (
        <nav
          aria-label="Request pages"
          className="flex items-center justify-between gap-2 px-1"
        >
          <span
            className="font-mono text-[11px] text-muted-foreground tabular-nums"
            aria-live="polite"
          >
            {current * PAGE + 1}–{Math.min((current + 1) * PAGE, groups.length)}{" "}
            of {groups.length}
          </span>
          <span className="flex gap-1">
            {(
              [
                [-1, "Previous page", ChevronLeftIcon],
                [1, "Next page", ChevronRightIcon],
              ] as const
            ).map(([by, label, Icon]) => (
              <button
                key={label}
                type="button"
                aria-label={label}
                disabled={current + by < 0 || current + by >= pages}
                onClick={() => setPage(current + by)}
                className="grid size-7 place-items-center rounded-sm border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-35 disabled:hover:bg-card"
              >
                <Icon className="size-4" aria-hidden="true" />
              </button>
            ))}
          </span>
        </nav>
      )}
    </div>
  );
}
