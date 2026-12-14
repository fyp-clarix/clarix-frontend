"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { RotateCcwIcon } from "lucide-react";
import {
  DEFAULT_FILTERS,
  KINDS,
  PERIODS,
  SCOPES,
  SORTS,
  type Filters,
  type Kind,
} from "../../lib/leaderboard";
import { useLeaderboardCategories, useLeaderboardEvents } from "../../queries";

const ALL = "__all";

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex max-w-full overflow-x-auto rounded-full border border-border bg-background p-1 [scrollbar-width:none]"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "shrink-0 rounded-full px-3 py-1.5 font-mono text-[11px] tracking-[0.08em] whitespace-nowrap uppercase transition-colors sm:px-3.5 focus-visible:outline-2 focus-visible:outline-ring",
            value === o.value
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Pick({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: string;
  items: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="grid min-w-0 gap-1">
      <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
        {label}
      </span>
      <Select
        items={items}
        value={value}
        onValueChange={(v) => v && onChange(v)}
      >
        <SelectTrigger
          size="sm"
          aria-label={label}
          className="w-full rounded-sm"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {items.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}

// Organizations only deliver; people volunteer and donate. A contribution kind that can't apply to the chosen
// scope falls back to every contribution.
const KIND_FOR: Record<Filters["scope"], Kind[]> = {
  all: ["all", "deliveries", "volunteering", "donations"],
  organizations: ["all", "deliveries"],
  people: ["all", "volunteering", "donations"],
};

/** Who, when, what kind, which category and event, and what to rank by. */
export function LeaderboardFilters({
  filters,
  onChange,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
}) {
  const categories = useLeaderboardCategories();
  const events = useLeaderboardEvents();
  const set = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    if (!KIND_FOR[next.scope].includes(next.kind)) next.kind = "all";
    onChange(next);
  };
  const changed = (Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]).some(
    (k) => filters[k] !== DEFAULT_FILTERS[k],
  );

  return (
    <div className="grid min-w-0 gap-4 rounded-md border border-border bg-card p-4 sm:p-5">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <Segmented
          label="Who"
          options={SCOPES}
          value={filters.scope}
          onChange={(scope) => set({ scope })}
        />
        <Segmented
          label="When"
          options={PERIODS}
          value={filters.period}
          onChange={(period) => set({ period })}
        />
        {changed && (
          <button
            type="button"
            onClick={() => onChange(DEFAULT_FILTERS)}
            className="ml-auto inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
          >
            <RotateCcwIcon className="size-3.5" aria-hidden="true" />
            Reset
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Pick
          label="Contribution"
          value={filters.kind}
          items={KINDS.filter((k) => KIND_FOR[filters.scope].includes(k.value))}
          onChange={(v) => set({ kind: v as Kind })}
        />
        <Pick
          label="Category"
          value={filters.category ?? ALL}
          items={[
            { value: ALL, label: "All categories" },
            ...(categories.data ?? []).map((c) => ({
              value: c.code,
              label: c.name,
            })),
          ]}
          onChange={(v) => set({ category: v === ALL ? null : v })}
        />
        <Pick
          label="Event"
          value={filters.event ?? ALL}
          items={[
            { value: ALL, label: "All events and appeals" },
            ...(events.data ?? []).map((e) => ({
              value: e.id,
              label: e.title,
            })),
          ]}
          onChange={(v) => set({ event: v === ALL ? null : v })}
        />
        <Pick
          label="Rank by"
          value={filters.sort}
          items={SORTS}
          onChange={(v) => set({ sort: v as Filters["sort"] })}
        />
      </div>
    </div>
  );
}
