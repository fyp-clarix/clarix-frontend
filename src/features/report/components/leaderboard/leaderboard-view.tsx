"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useHydrated } from "@/hooks/use-hydrated";
import type { LeaderboardEntry } from "@/lib/api";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import { TrophyIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  formatPoints,
  readFilters,
  toParams,
  toSearch,
  type Filters,
} from "../../lib/leaderboard";
import { useLeaderboard } from "../../queries";
import { EntryDrawer } from "./entry-drawer";
import { LeaderboardFilters } from "./leaderboard-filters";
import { Podium } from "./podium";
import { RankedList } from "./ranked-list";

/**
 * /leaderboard: organizations and people ranked by completed contributions (deliveries, volunteer missions and
 * confirmed donations), with the first three on a podium. Filters live in the URL so a board can be shared.
 */
export function LeaderboardView() {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const { account, isLoading: sessionLoading } = useAuth();
  const filters = readFilters(search);
  // Wait for the session so a signed-in viewer gets people's pictures without a second load.
  const ready = hydrated && !sessionLoading;
  const board = useLeaderboard(toParams(filters), !!account);
  const [open, setOpen] = useState<LeaderboardEntry | null>(null);
  const items = ready ? (board.data?.items ?? []) : [];
  const selfIds = [account?.id, account?.membership?.organizationId].filter(
    (v): v is string => !!v,
  );

  const change = (f: Filters) =>
    router.replace(`${pathname}${toSearch(f)}`, { scroll: false });

  return (
    <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-[minmax(0,1fr)] content-start gap-5 px-4 pt-24 pb-20 sm:px-5">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-border pb-4">
        <div className="grid gap-2">
          <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-primary uppercase">
            <TrophyIcon className="size-3.5" aria-hidden="true" />
            Completed contributions only
          </p>
          <h1 className="font-heading text-[clamp(2.4rem,5vw,3.5rem)] leading-[0.85] font-extrabold text-foreground uppercase">
            Leader<span className="text-primary">board</span>
          </h1>
        </div>
        <div className="grid min-w-0 justify-items-start gap-2.5 lg:justify-items-end">
          {board.data && (
            <dl className="flex flex-wrap gap-x-4 gap-y-1">
              {(
                [
                  ["ranked", String(board.data.participants)],
                  ["deliveries", String(board.data.totals.deliveries)],
                  ["missions", String(board.data.totals.volunteerMissions)],
                  [
                    `${TOKEN_SYMBOL} donated`,
                    formatAmount(board.data.totals.donated),
                  ],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex items-baseline gap-1.5">
                  <dd className="font-heading text-lg leading-none font-extrabold tabular-nums">
                    {value}
                  </dd>
                  <dt className="font-mono text-[10px] tracking-[0.1em] text-muted-foreground uppercase">
                    {label}
                  </dt>
                </div>
              ))}
            </dl>
          )}
          <LeaderboardFilters filters={filters} onChange={change} />
        </div>
      </header>

      <div className="min-w-0">
        {!ready || board.isLoading ? (
          <div className="grid gap-4" aria-busy="true">
            <div className="grid grid-cols-3 items-end gap-4">
              <Skeleton className="h-52" />
              <Skeleton className="h-64" />
              <Skeleton className="h-44" />
            </div>
            <Skeleton className="h-64 w-full" />
          </div>
        ) : board.isError ? (
          <div className="rounded-md border border-border bg-card px-5 py-12 text-center">
            <p className="text-sm text-muted-foreground">
              Couldn&apos;t load the leaderboard.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3 rounded-sm"
              onClick={() => board.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <p className="rounded-md border border-dashed border-border px-5 py-16 text-center text-sm text-muted-foreground">
            No completed contributions match these filters yet.
          </p>
        ) : (
          <div
            className={cn(
              "grid gap-6 transition-opacity",
              board.isPlaceholderData && "opacity-60",
            )}
            aria-busy={board.isPlaceholderData}
          >
            {/* A spotlight behind the podium. */}
            <section aria-label="Podium" className="relative isolate pt-2">
              <div
                className="pointer-events-none absolute inset-x-0 -top-10 -z-10 mx-auto h-[130%] max-w-3xl rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--primary)_18%,transparent),transparent)]"
                aria-hidden="true"
              />
              <Podium
                entries={items}
                sort={filters.sort}
                onOpen={setOpen}
                selfIds={selfIds}
              />
            </section>
            <RankedList
              entries={items.slice(3)}
              sort={filters.sort}
              onOpen={setOpen}
              selfIds={selfIds}
            />
            {board.data && board.data.participants > items.length && (
              <p className="text-center font-mono text-[11px] text-muted-foreground">
                Showing the top {items.length} of {board.data.participants} ·{" "}
                {formatPoints(board.data.totals.points)} points in all
              </p>
            )}
          </div>
        )}
      </div>

      <EntryDrawer
        entry={open}
        points={board.data?.points}
        onClose={() => setOpen(null)}
      />
    </main>
  );
}
