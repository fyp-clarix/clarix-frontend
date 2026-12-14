"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import type { LeaderboardEntry } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Building2Icon, ChevronRightIcon, UserRoundIcon } from "lucide-react";
import { scoreOf, type Sort } from "../../lib/leaderboard";

/** Fourth place down: rank, picture, name and score only. A row opens the details. */
export function RankedList({
  entries,
  sort,
  onOpen,
  selfIds,
}: {
  entries: LeaderboardEntry[];
  sort: Sort;
  onOpen: (e: LeaderboardEntry) => void;
  selfIds: string[];
}) {
  if (!entries.length) return null;
  return (
    <ol
      className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card"
      aria-label="Ranking from fourth place"
    >
      {entries.map((e) => {
        const score = scoreOf(e, sort);
        const self = selfIds.includes(e.id);
        return (
          <li key={`${e.kind}-${e.id}`}>
            <button
              type="button"
              onClick={() => onOpen(e)}
              className={cn(
                "group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:gap-4 sm:px-5",
                self && "bg-primary/8",
              )}
            >
              <span className="w-8 shrink-0 text-right font-heading text-2xl leading-none font-extrabold text-muted-foreground tabular-nums">
                {e.rank}
              </span>
              <EntityAvatar
                url={e.pictureUrl}
                id={e.id}
                name={e.name}
                size={40}
                kind={e.kind === "ORGANIZATION" ? "organization" : undefined}
                className="rounded-full"
              />
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <span className="truncate text-[15px] font-medium">
                  {e.name}
                </span>
                {e.kind === "ORGANIZATION" ? (
                  <Building2Icon
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-label="Organization"
                  />
                ) : (
                  <UserRoundIcon
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-label="Member"
                  />
                )}
                {self && (
                  <span className="font-mono text-[10px] tracking-[0.12em] text-primary uppercase">
                    You
                  </span>
                )}
              </span>
              <span className="shrink-0 font-heading text-2xl leading-none font-extrabold tabular-nums">
                {score.value}{" "}
                <span className="font-mono text-[11px] font-normal text-muted-foreground uppercase">
                  {score.unit}
                </span>
              </span>
              <ChevronRightIcon
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
