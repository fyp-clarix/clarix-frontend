"use client";

import { WaitingForYou } from "./waiting-for-you";
import { usePageContext } from "@/hooks/use-page-context";
import { CategoryChip } from "@/components/display/category-chip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { EventAssignment } from "@/lib/api";
import { TableIcon, WorkflowIcon } from "lucide-react";
import { useMemo, useState } from "react";
import {
  boardLanes,
  buildBoard,
  laneKey as laneOf,
  sortItems,
  SORTS,
  type BoardSort,
  type BoardStatus,
} from "../../lib/allocation-board";
import { orgColors, takingPart } from "../../lib/org-colors";
import {
  useEventAssignments,
  useEventMissions,
  useEventNeeds,
  useEventStock,
} from "../../queries/allocation";
import { FilterChips } from "../filter-chips";
import { ListState } from "../list-state";
import { AllocationMatrix } from "./allocation-matrix";
import { AllocationSankey } from "./allocation-sankey";

type View = "matrix" | "sankey";

// One page of 100 covers a simulation event's proposals.
const ALL = { pageSize: 100 } as const;

const STATUSES = [
  { value: "all", label: "All activity" },
  { value: "draft", label: "Drafts only" },
  { value: "approved", label: "Approved" },
] as const satisfies readonly { value: BoardStatus; label: string }[];

const VIEWS = [
  { value: "matrix", label: "Matrix", icon: TableIcon },
  { value: "sankey", label: "Flow", icon: WorkflowIcon },
] as const;

const eyebrow =
  "font-mono text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase";

type AllocationSectionProps = {
  orgId: string;
  eventId: string;
  canAllocate: boolean;
  /** A participant commits its own stock in its own column (2026-12-14). */
  canCommitOwn: boolean;
  /** The viewer may accept or reject allocations of its own organization's stock. */
  canDecide: boolean;
  /** An ask a notification linked to: its cell opens in the matrix. */
  focusProposal?: string | null;
};

/**
 * Workspace → Events → one event, for the lead organization: who gives what to which request, one category and unit at
 * a time. The flow shows proportions; the matrix is where lead coordinators (`canAllocate`) propose and withdraw.
 * Another organization accepts before its stock becomes a mission; the lead's own is committed at once.
 */
export function AllocationSection({
  orgId,
  eventId,
  canAllocate,
  canCommitOwn,
  canDecide,
  focusProposal,
}: AllocationSectionProps) {
  const needs = useEventNeeds(eventId);
  const event = useEventStock(eventId);
  const drafts = useEventAssignments(orgId, eventId, {
    status: "PROPOSED",
    ...ALL,
  });
  const approved = useEventAssignments(orgId, eventId, {
    status: "OWNER_ACCEPTED",
    ...ALL,
  });

  // Open, delivered and cancelled missions, so each allocation shows whether it is on the way, done or void.
  const openMissions = useEventMissions(orgId, eventId, ALL);
  const doneMissions = useEventMissions(orgId, eventId, {
    status: "COMPLETED",
    ...ALL,
  });
  const cancelledMissions = useEventMissions(orgId, eventId, {
    status: "CANCELLED",
    ...ALL,
  });
  const missionStatus = useMemo(
    () =>
      new Map(
        [
          ...(openMissions.data?.items ?? []),
          ...(doneMissions.data?.items ?? []),
          ...(cancelledMissions.data?.items ?? []),
        ].map((m) => [m.id, m.status]),
      ),
    [openMissions.data, doneMissions.data, cancelledMissions.data],
  );

  const [laneKey, setLaneKey] = useState<string | null>(null);
  const [status, setStatus] = useState<BoardStatus>("all");
  const [sort, setSort] = useState<BoardSort>("short");
  const [view, setView] = useState<View>("matrix");

  const organizations = useMemo(
    () => (event.data ? takingPart(event.data) : []),
    [event.data],
  );
  const colorOf = useMemo(() => orgColors(organizations), [organizations]);
  const lanes = useMemo(
    () => (needs.data && event.data ? boardLanes(needs.data, event.data) : []),
    [needs.data, event.data],
  );
  const lane = lanes.find((l) => l.key === laneKey) ?? lanes[0];

  // The ask whose cell is open: from a notification's link, or a chip in "asks for your stock".
  const [focus, setFocus] = useState<string | null>(focusProposal ?? null);
  const [linked, setLinked] = useState(focusProposal ?? null);
  if ((focusProposal ?? null) !== linked) {
    setLinked(focusProposal ?? null);
    setFocus(focusProposal ?? null);
  }
  const openAsk = (p: EventAssignment) => {
    setLaneKey(laneOf(p.item.category.code, p.item.unit));
    setView("matrix");
    setFocus(p.id);
  };
  // A linked ask may sit in another category: show its lane once its proposal has loaded.
  const [laned, setLaned] = useState<string | null>(null);
  const target = focus
    ? drafts.data?.items.find((p) => p.id === focus)
    : undefined;
  if (target && laned !== target.id) {
    setLaned(target.id);
    openAsk(target);
  }
  usePageContext(
    lane
      ? { view: `${lane.name} (${lane.unit}), ${view} view`, level: 2 }
      : null,
  );
  const board = useMemo(() => {
    if (!lane || !needs.data || !event.data) return null;
    // Waiting and accepted come from two queries that refresh one after the other: just after an ask is accepted,
    // both can hold it. Keep one per id, the accepted copy (listed second) winning.
    const proposals = [
      ...new Map(
        [...(drafts.data?.items ?? []), ...(approved.data?.items ?? [])].map(
          (p) => [p.id, p],
        ),
      ).values(),
    ];
    const built = buildBoard({
      lane,
      needs: needs.data,
      event: event.data,
      organizations,
      colorOf,
      proposals,
    });
    return { ...built, items: sortItems(built, sort) };
  }, [
    lane,
    needs.data,
    event.data,
    organizations,
    colorOf,
    drafts.data,
    approved.data,
    sort,
  ]);

  const loading =
    needs.isLoading ||
    event.isLoading ||
    drafts.isLoading ||
    approved.isLoading;
  const failed =
    needs.isError || event.isError || drafts.isError || approved.isError;

  return (
    <section aria-label="Allocation" className="grid gap-5">
      <WaitingForYou
        orgId={orgId}
        eventId={eventId}
        focusId={focus}
        onOpen={openAsk}
      />
      <ListState
        isLoading={loading}
        isError={failed}
        isEmpty={!lanes.length}
        what="this event's allocations"
        empty="No request or declared stock to allocate yet."
        onRetry={() =>
          Promise.all([
            needs.refetch(),
            event.refetch(),
            drafts.refetch(),
            approved.refetch(),
          ])
        }
      >
        {board && lane && (
          <div className="grid gap-4">
            {/* Filters, shared by both views. */}
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
                <label className="grid gap-1">
                  <span className={eyebrow}>Category</span>
                  <Select
                    items={lanes.map((l) => ({
                      value: l.key,
                      label: `${l.name} · ${l.unit}`,
                    }))}
                    value={lane.key}
                    onValueChange={(v) => v && setLaneKey(v)}
                  >
                    <SelectTrigger
                      size="sm"
                      aria-label="Category"
                      className="min-w-56 rounded-sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent
                      alignItemWithTrigger={false}
                      className="w-auto min-w-(--anchor-width)"
                    >
                      {lanes.map((l) => (
                        <SelectItem key={l.key} value={l.key}>
                          <span className="flex w-full items-center gap-2.5">
                            <CategoryChip code={l.code} size="sm" />
                            <span>
                              {l.name}{" "}
                              <span className="text-muted-foreground">
                                · {l.unit}
                              </span>
                            </span>
                            {l.openItems > 0 && (
                              <span className="ml-auto pl-6 font-mono text-[11px] text-muted-foreground tabular-nums">
                                {l.openItems} open
                              </span>
                            )}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
                <label className="grid gap-1">
                  <span className={eyebrow}>Sort</span>
                  <Select
                    items={SORTS}
                    value={sort}
                    onValueChange={(v) => v && setSort(v as BoardSort)}
                  >
                    <SelectTrigger
                      size="sm"
                      aria-label="Sort requests"
                      className="min-w-44 rounded-sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent alignItemWithTrigger={false}>
                      {SORTS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
              </div>
              <div
                role="group"
                aria-label="View"
                className="inline-flex rounded-sm border border-border bg-card p-0.5"
              >
                {VIEWS.map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={view === value}
                    onClick={() => setView(value)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                      view === value
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {view === "sankey" ? (
              <AllocationSankey board={board} status={status} />
            ) : (
              <AllocationMatrix
                board={board}
                status={status}
                orgId={orgId}
                eventId={eventId}
                canAllocate={canAllocate}
                canCommitOwn={canCommitOwn}
                canDecide={canDecide}
                missionStatus={missionStatus}
                focusProposal={focus}
                onFocusDone={() => setFocus(null)}
              />
            )}
          </div>
        )}
      </ListState>
    </section>
  );
}
