"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AgentActionPage, AgentActionSource } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ACTION_SOURCE, ACTION_SOURCES } from "../../constants";

/** All events, General (null), or one event's id. */
export type EventFilter = string | null | undefined;

const ALL = "all";
const GENERAL = "general";

type Props = {
  source: AgentActionSource | undefined;
  onSource: (source: AgentActionSource | undefined) => void;
  event: EventFilter;
  onEvent: (event: EventFilter) => void;
  /** Every event with history, and how many changes each has, for the source chosen. */
  groups: AgentActionPage["groups"];
};

/** The history's two filters: how a change was approved (pills) and which event it belongs to (a select). */
export function HistoryFilters({
  source,
  onSource,
  event,
  onEvent,
  groups,
}: Props) {
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  const options = [
    { value: ALL, label: `All events (${total})` },
    ...groups.map((group) => ({
      value: group.event?.id ?? GENERAL,
      label: `${group.event?.title ?? "General"} (${group.count})`,
    })),
  ];
  const value = event === undefined ? ALL : (event ?? GENERAL);
  // A chosen event with no history for this source still has to show as chosen.
  if (!options.some((option) => option.value === value))
    options.push({
      value,
      label: value === GENERAL ? "General (0)" : "This event (0)",
    });

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div
        role="group"
        aria-label="How it was approved"
        className="flex flex-wrap gap-1.5"
      >
        {[undefined, ...ACTION_SOURCES].map((s) => (
          <button
            key={s ?? ALL}
            type="button"
            aria-pressed={source === s}
            onClick={() => onSource(s)}
            className={cn(
              "rounded-full border px-3 py-1 font-mono text-[11px] tracking-[0.1em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              source === s
                ? "border-foreground bg-foreground text-background"
                : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground",
            )}
          >
            {s ? ACTION_SOURCE[s] : "All"}
          </button>
        ))}
      </div>
      <Select
        items={options}
        value={value}
        onValueChange={(next) =>
          next &&
          onEvent(next === ALL ? undefined : next === GENERAL ? null : next)
        }
      >
        <SelectTrigger
          size="sm"
          aria-label="Event"
          className="w-full max-w-64 min-w-0 rounded-sm sm:w-64"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
