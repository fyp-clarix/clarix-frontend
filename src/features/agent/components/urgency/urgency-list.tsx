"use client";

import { Skeleton } from "@/components/ui/skeleton";
import type { UrgencyScore } from "@/lib/api";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useState } from "react";
import { UrgencyPopover } from "./urgency-badge";

type Sort = "urgency" | "title";

/**
 * Open requests with their urgency, most urgent first, with a sort toggle. Each badge opens the reasoning (and, for
 * those allowed, the override). Rows link to the request's page.
 */
export function UrgencyList({
  items,
  isLoading,
  canOverride,
  hrefFor,
  empty,
}: {
  items: UrgencyScore[] | undefined;
  isLoading: boolean;
  canOverride: boolean;
  hrefFor: (requestId: string) => string;
  empty: string;
}) {
  const [sort, setSort] = useState<Sort>("urgency");

  if (isLoading)
    return (
      <div className="grid gap-2" aria-busy="true">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  if (!items?.length) return <p className="rounded-sm border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">{empty}</p>;

  const rows = sort === "urgency" ? items : [...items].sort((a, b) => a.requestTitle.localeCompare(b.requestTitle));

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-end gap-1.5 font-mono text-[11px] text-muted-foreground" role="group" aria-label="Sort requests">
        Sort by
        {(["urgency", "title"] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={sort === s}
            onClick={() => setSort(s)}
            className={cn("rounded-full border px-2.5 py-0.5 tracking-wide uppercase transition-colors", sort === s ? "border-foreground text-foreground" : "border-border hover:text-foreground")}
          >
            {s === "urgency" ? "Urgency" : "Title"}
          </button>
        ))}
      </div>
      <ul className="divide-y divide-border rounded-sm border border-border bg-card">
        {rows.map((u) => (
          <li key={u.requestId} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
            <UrgencyPopover entry={u} canOverride={canOverride} />
            <Link href={hrefFor(u.requestId)} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">
              {u.requestTitle}
            </Link>
            {u.overrideScore !== null && <span className="font-mono text-[10.5px] tracking-wide text-muted-foreground uppercase">Set by a person</span>}
            <span className="line-clamp-1 w-full text-[12px] text-muted-foreground sm:w-auto sm:max-w-[45%]">{u.explanation}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
