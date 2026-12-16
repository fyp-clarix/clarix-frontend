"use client";

import { canDrawMaps } from "@/components/display/malaysia-map/map-style";
import { useHydrated } from "@/hooks/use-hydrated";
import { usePageContext } from "@/hooks/use-page-context";
import { CategoryChip } from "@/components/display/category-chip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { buttonVariants } from "@/components/ui/button";
import { RequestModal } from "@/features/request/components/public/request-modal";
import { errorMessage, type EventAssignment } from "@/lib/api";
import { requestRef } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BoxIcon, LightbulbIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import {
  boardLanes,
  buildBoard,
  groupByRequest,
  hasWaiting,
  matchesRequest,
  SORTS,
  type BoardSort,
} from "../../lib/allocation-board";
import { orgColors, takingPart } from "../../lib/org-colors";
import {
  useEventAssignments,
  useEventMissions,
  useEventNeeds,
  useEventStock,
  useEventUrgencyScores,
  useWithdrawAssignment,
} from "../../queries/allocation";
import { ConfirmDialog } from "../dialogs/confirm-dialog";
import { ListState } from "../list-state";
import { RequestList } from "./ledger/request-list";
import { RequestPane } from "./ledger/request-pane";

// The 3D view and its libraries load only when it is opened.
const ReliefModal = dynamic(
  () => import("./visual/relief-modal").then((m) => m.ReliefModal),
  { ssr: false },
);

const ALL_LANES = "all";

// One page of 100 covers a simulation event's proposals.
const ALL = { pageSize: 100 } as const;

type AllocationSectionProps = {
  orgId: string;
  eventId: string;
  canAllocate: boolean;
  /** A participant commits its own stock in its own column (2026-12-14). */
  canCommitOwn: boolean;
  /** The viewer may accept or reject allocations of its own organization's stock. */
  canDecide: boolean;
  /** Show the link to the event's suggestions. */
  showSuggestions: boolean;
  /** An ask a notification linked to: its request is picked and its stretch of the bar opens. */
  focusProposal?: string | null;
  /** A request a link pointed at: it is picked in the list. */
  focusRequest?: string | null;
};

/**
 * Workspace → Events → one event's "Requests & allocation" tab (2026-12-16): the event's requests on the left, the
 * most urgent first, and the picked request's items on the right, each a bar of who covers how much. Lead coordinators
 * (`canAllocate`) allocate from "+ Allocate"; another organization accepts before its stock becomes a mission (the
 * viewer's own is committed at once). "View request" opens the request's details; "Visualize" the 3D map.
 */
export function AllocationSection({
  orgId,
  eventId,
  canAllocate,
  canCommitOwn,
  canDecide,
  showSuggestions,
  focusProposal,
  focusRequest,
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

  // Every category in one matrix by default (2026-12-14); one category narrows it.
  const [laneKey, setLaneKey] = useState<string>(ALL_LANES);
  const [sort, setSort] = useState<BoardSort>("urgent");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // On a phone one pane shows at a time: the list until a request is picked.
  const [phoneItems, setPhoneItems] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState<EventAssignment | null>(null);
  const withdraw = useWithdrawAssignment(orgId, eventId);
  const urgency = useEventUrgencyScores(eventId);
  const [visual, setVisual] = useState(false);
  // No WebGL, no map: the ledger already says everything.
  const hydrated = useHydrated();
  const canVisual = hydrated && canDrawMaps();
  // A request item to bring into view: from the 3D view's "Open in ledger".
  const [focusItem, setFocusItem] = useState<string | null>(null);

  const organizations = useMemo(
    () => (event.data ? takingPart(event.data) : []),
    [event.data],
  );
  const colorOf = useMemo(() => orgColors(organizations), [organizations]);
  const lanes = useMemo(
    () => (needs.data && event.data ? boardLanes(needs.data, event.data) : []),
    [needs.data, event.data],
  );
  const picked = useMemo(
    () => lanes.filter((l) => l.key === laneKey),
    [lanes, laneKey],
  );
  // A category that has since gone (its last item closed) falls back to all of them.
  const selectValue = picked.length ? laneKey : ALL_LANES;

  // The ask to mark among the picked request's proposals: from a notification's link.
  const [focus, setFocus] = useState<string | null>(focusProposal ?? null);
  const [linked, setLinked] = useState(focusProposal ?? null);
  if ((focusProposal ?? null) !== linked) {
    setLinked(focusProposal ?? null);
    setFocus(focusProposal ?? null);
  }
  usePageContext(
    lanes.length
      ? {
          view: `${picked.length ? `${picked[0].name} (${picked[0].unit})` : "all categories"}, ${visual ? "3D map" : "requests and their items"}`,
          level: 2,
        }
      : null,
  );
  // One board per category and unit, so different units are never added together; the matrix shows them as sections.
  // Waiting and accepted come from two queries that refresh one after the other: just after an ask is accepted,
  // both can hold it. Keep one per id, the accepted copy (listed second) winning.
  const proposals = useMemo(
    () => [
      ...new Map(
        [...(drafts.data?.items ?? []), ...(approved.data?.items ?? [])].map(
          (p) => [p.id, p],
        ),
      ).values(),
    ],
    [drafts.data, approved.data],
  );
  // One board per category and unit, so different units are never added together.
  const allBoards = useMemo(() => {
    if (!needs.data || !event.data) return null;
    return lanes
      .map((lane) =>
        buildBoard({
          lane,
          needs: needs.data,
          event: event.data,
          organizations,
          colorOf,
          proposals,
        }),
      )
      .filter((b) => b.items.length > 0 || b.flows.length > 0);
  }, [lanes, needs.data, event.data, organizations, colorOf, proposals]);
  const boards = useMemo(
    () =>
      allBoards &&
      (picked.length
        ? allBoards.filter((b) => b.lane.key === laneKey)
        : allBoards),
    [allBoards, picked.length, laneKey],
  );
  const scores = useMemo(
    () => new Map((urgency.data ?? []).map((u) => [u.requestId, u])),
    [urgency.data],
  );
  const scoreOf = useMemo(
    () => new Map([...scores].map(([id, u]) => [id, u.score])),
    [scores],
  );
  // Every request of the event; with one category picked, only the requests asking for it.
  const groups = useMemo(
    () =>
      boards
        ? groupByRequest(
            boards,
            sort,
            scoreOf,
            picked.length ? [] : (needs.data?.requests ?? []),
          )
        : [],
    [boards, sort, scoreOf, picked.length, needs.data],
  );
  // Requests with a proposal still waiting come first, whatever the order below them.
  const shown = useMemo(() => {
    const hits = groups.filter((g) =>
      matchesRequest(g, requestRef(g.request.id), query),
    );
    return [...hits.filter(hasWaiting), ...hits.filter((g) => !hasWaiting(g))];
  }, [groups, query]);

  // A linked ask or a map's item: pick its request, once per target, whatever the filters were.
  const wanted = focus ?? focusItem;
  const [turned, setTurned] = useState<string | null>(null);
  if (wanted && turned !== wanted) {
    const hit = groups.find((g) =>
      g.rows.some(({ board, row }) =>
        focus
          ? board.flows.some(
              (f) =>
                f.itemId === row.item.id &&
                f.proposals.some((p) => p.id === focus),
            )
          : row.item.id === focusItem,
      ),
    );
    if (hit) {
      setTurned(wanted);
      setSelectedId(hit.request.id);
      setQuery("");
      setPhoneItems(true);
    }
  }
  // A link straight to a request (Sirius pointing at an urgent one): pick it, once per link.
  const [turnedRequest, setTurnedRequest] = useState<string | null>(null);
  if (
    focusRequest &&
    turnedRequest !== focusRequest &&
    groups.some((g) => g.request.id === focusRequest)
  ) {
    setTurnedRequest(focusRequest);
    setSelectedId(focusRequest);
    setQuery("");
    setPhoneItems(true);
  }
  const selected =
    shown.find((g) => g.request.id === selectedId) ?? shown[0] ?? null;
  const viewed = needs.data?.requests.find((r) => r.id === viewing) ?? null;
  // The request on screen, for Sirius: the one whose details are open, else the one picked in the list.
  const onScreen = viewed ?? selected?.request ?? null;
  usePageContext(
    onScreen
      ? {
          entities: [
            { kind: "request", id: onScreen.id, label: onScreen.title },
          ],
        }
      : null,
  );

  async function confirmWithdraw() {
    if (!withdrawing) return;
    try {
      await withdraw.mutateAsync(withdrawing.id);
      toast.success("Proposal withdrawn.");
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't save that. Try again."));
    } finally {
      setWithdrawing(null);
    }
  }

  const loading =
    needs.isLoading ||
    event.isLoading ||
    drafts.isLoading ||
    approved.isLoading;
  const failed =
    needs.isError || event.isError || drafts.isError || approved.isError;

  return (
    <section aria-label="Allocation" className="grid gap-5">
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
        {boards && (
          <div className="grid gap-4">
            {/* Find a request: search and status, then category, order and the other views. */}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <label className="relative">
                  <SearchIcon
                    className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search requests"
                    aria-label="Search requests by ID, title, place or item"
                    className="h-8 w-56 rounded-sm border border-border bg-card pr-2 pl-8 text-[13px] text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  />
                </label>
                <div>
                  <Select
                    items={[
                      { value: ALL_LANES, label: "All categories" },
                      ...lanes.map((l) => ({
                        value: l.key,
                        label: `${l.name} · ${l.unit}`,
                      })),
                    ]}
                    value={selectValue}
                    onValueChange={(v) => v && setLaneKey(v)}
                  >
                    <SelectTrigger
                      size="sm"
                      aria-label="Category"
                      className="min-w-48 rounded-sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent
                      alignItemWithTrigger={false}
                      className="w-auto min-w-(--anchor-width)"
                    >
                      <SelectItem value={ALL_LANES}>
                        <span className="flex w-full items-center gap-2.5">
                          All categories
                          <span className="ml-auto pl-6 font-mono text-[11px] text-muted-foreground tabular-nums">
                            {lanes.reduce((n, l) => n + l.openItems, 0)} open
                          </span>
                        </span>
                      </SelectItem>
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
                </div>
                <div>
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
                </div>
                {showSuggestions && (
                  <Link
                    href={`/organizations/${orgId}/workspace/agent?event=${eventId}`}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "rounded-sm",
                    )}
                  >
                    <LightbulbIcon aria-hidden="true" />
                    Suggestions
                  </Link>
                )}
              </div>
              {canVisual && (
                <button
                  type="button"
                  onClick={() => setVisual(true)}
                  title="See it on a 3D map"
                  className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 text-[13px] text-foreground transition-colors hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <BoxIcon className="size-4" aria-hidden="true" />
                  Visualize
                </button>
              )}
            </div>

            <div className="grid min-w-0 items-start gap-4 md:grid-cols-[19rem_minmax(0,1fr)]">
              <RequestList
                groups={shown}
                selectedId={selected?.request.id ?? null}
                onSelect={(id) => {
                  setSelectedId(id);
                  setPhoneItems(true);
                }}
                scores={scoreOf}
                className={cn(phoneItems && "max-md:hidden")}
              />
              <RequestPane
                key={selected?.request.id}
                group={selected}
                onView={setViewing}
                onBack={() => setPhoneItems(false)}
                className={cn(!phoneItems && "max-md:hidden")}
                orgId={orgId}
                eventId={eventId}
                canAllocate={canAllocate}
                canCommitOwn={canCommitOwn}
                canDecide={canDecide}
                missionStatus={missionStatus}
                focusProposal={focus}
                focusItem={focusItem}
                onWithdraw={setWithdrawing}
              />
            </div>

            {needs.data && (
              <RequestModal
                request={viewed}
                eventStatus={needs.data.event.status}
                onClose={() => setViewing(null)}
              />
            )}
            <ConfirmDialog
              open={withdrawing !== null}
              title="Withdraw this proposal?"
              description={`${withdrawing?.stock.owner.name ?? "The owner"} hasn't answered yet. Withdrawing takes it off their list.`}
              confirmLabel="Withdraw"
              destructive
              pending={withdraw.isPending}
              onClose={() => setWithdrawing(null)}
              onConfirm={confirmWithdraw}
            />
            {visual && allBoards && event.data && (
              <ReliefModal
                boards={allBoards}
                event={event.data}
                organizations={organizations}
                colorOf={colorOf}
                missionStatus={missionStatus}
                onClose={() => setVisual(false)}
                onOpenItem={(itemId) => {
                  setVisual(false);
                  setLaneKey(ALL_LANES);
                  setFocus(null);
                  setFocusItem(itemId);
                }}
              />
            )}
          </div>
        )}
      </ListState>
    </section>
  );
}
