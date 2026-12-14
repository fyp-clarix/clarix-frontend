"use client";

import { CategoryChip } from "@/components/display/category-chip";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { errorMessage, type EventAssignment } from "@/lib/api";
import { dateFormat, requestRef } from "@/lib/format";
import { formatQuantity, fromMilli } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  TriangleAlertIcon,
} from "lucide-react";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { toast } from "sonner";
import {
  amount,
  draftStripes,
  coveredElsewhere,
  flowOf,
  overCommitted,
  overProposed,
  percent,
  shortfall,
  toNumber,
  ZERO,
  type Board,
  type BoardItem,
  type BoardOrg,
  type BoardStatus,
} from "../../lib/allocation-board";
import type { EventOrganization } from "../../lib/org-colors";
import { useWithdrawAssignment } from "../../queries/allocation";
import { ConfirmDialog } from "../dialogs/confirm-dialog";
import { CellEditor } from "./cell-editor";

// Rows a page, across categories (2026-12-14: one matrix for every category, so more rows fit than one lane had).
const PAGE = 8;
// The fulfilment column stays at the right edge while the organizations scroll.
const STICKY_END = "sticky right-0 z-[2] w-56 min-w-56 border-l bg-card";
// A light line between columns.
// The first organization column leans on the request column's own line instead.
const COL_LINE =
  "border-l border-border/60 [td&:first-of-type]:border-l-0 [th&:nth-child(2)]:border-l-0";

export type MatrixProps = {
  /** One board per category and unit, in the order to show them; units are never added across boards. */
  boards: Board[];
  /** Taking part, lead first: the column order. */
  organizations: EventOrganization[];
  status: BoardStatus;
  /** The viewer's organization: the event lead. */
  orgId: string;
  eventId: string;
  canAllocate: boolean;
  /** A participant commits its own stock in its own column (2026-12-14). */
  canCommitOwn: boolean;
  /** The viewer may accept or reject allocations of its own organization's stock. */
  canDecide: boolean;
  /** Mission id → status, so the editor tells delivered portions from ones on the way. */
  missionStatus: ReadonlyMap<string, string>;
  /** An ask to open: its cell's card opens on that piece, on whichever page holds it. */
  focusProposal?: string | null;
  /** The focused card was closed. */
  onFocusDone?: () => void;
};

// The lead's only decision here: taking back a proposal its owner hasn't answered.
type Decision = { proposal: EventAssignment };

/** One matrix row: a request item, in the board of its category and unit. */
type Row = { board: Board; row: BoardItem };

/**
 * The matrix: request items down (request ID and item name), organizations across, each cell what that organization
 * gives that item. Every category sits in one matrix, each under a header row with what each organization has left of
 * it in its own unit. Eight rows a page. Clicking a cell proposes, withdraws or decides there.
 */
export function AllocationMatrix({
  boards,
  organizations,
  status,
  orgId,
  eventId,
  canAllocate,
  canCommitOwn,
  canDecide,
  missionStatus,
  focusProposal,
  onFocusDone,
}: MatrixProps) {
  const all: Row[] = boards.flatMap((board) =>
    board.items.map((row) => ({ board, row })),
  );
  // Every organization with stock or allocations in any category shown, lead first.
  const inAny = new Map(
    boards.flatMap((b) => b.orgs.map((o) => [o.org.id, o] as const)),
  );
  const columns = organizations.flatMap((org) => {
    const o = inAny.get(org.id);
    return o ? [{ org, color: o.color }] : [];
  });

  const [page, setPage] = useState(1);
  // Turn to the page that holds the focused ask, once per ask.
  const focusFlow = focusProposal
    ? boards
        .flatMap((b) => b.flows)
        .find((f) => f.proposals.some((p) => p.id === focusProposal))
    : undefined;
  const [paged, setPaged] = useState<string | null>(null);
  if (focusFlow && focusProposal && paged !== focusProposal) {
    setPaged(focusProposal);
    const at = all.findIndex((r) => r.row.item.id === focusFlow.itemId);
    if (at >= 0) setPage(Math.floor(at / PAGE) + 1);
  }
  const [decision, setDecision] = useState<Decision | null>(null);
  const withdraw = useWithdrawAssignment(orgId, eventId);

  const pages = Math.max(1, Math.ceil(all.length / PAGE));
  const current = Math.min(page, pages);
  const rows = all.slice((current - 1) * PAGE, current * PAGE);

  async function decide() {
    if (!decision) return;
    try {
      await withdraw.mutateAsync(decision.proposal.id);
      toast.success("Proposal withdrawn.");
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't save that. Try again."));
    } finally {
      setDecision(null);
    }
  }

  if (!all.length) {
    return (
      <p className="rounded-sm border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
        No open request item to allocate here.
      </p>
    );
  }

  const first = (current - 1) * PAGE + 1;
  const last = Math.min(current * PAGE, all.length);

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] rounded-sm border border-border bg-card">
      {/* The organization columns scroll; the request and fulfilment columns stay put. */}
      <div className="overflow-x-auto overscroll-x-contain">
        <table className="w-full border-separate border-spacing-0 text-sm [&_tbody_tr:not(:last-child)>*]:border-b [&_thead_tr>*]:border-b">
          <caption className="sr-only">
            Allocations by category: request items in rows, grouped by
            category and unit, organizations in columns.
          </caption>
          <thead>
            <tr className="text-left align-top">
              <th
                scope="col"
                className="sticky left-0 z-[2] w-56 min-w-56 bg-card px-4 border-r py-3 font-mono text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase"
              >
                Request · item
              </th>
              {columns.map((c) => (
                <OrgHead
                  key={c.org.id}
                  org={c.org}
                  color={c.color}
                  ownOrgId={orgId}
                  over={boards.some((b) =>
                    b.orgs.some(
                      (o) => o.org.id === c.org.id && overCommitted(o) > ZERO,
                    ),
                  )}
                />
              ))}
              <th
                scope="col"
                className={cn(
                  STICKY_END,
                  "px-4 py-3 font-mono text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase",
                )}
              >
                Fulfilment
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ board, row }, i) => {
              const startsLane = i === 0 || rows[i - 1].board !== board;
              return (
                <Fragment key={row.item.id}>
                  {startsLane && (
                    <LaneRow
                      board={board}
                      columns={columns}
                      continued={i === 0 && first > 1 && all[first - 2].board === board}
                    />
                  )}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-[2] w-56 max-w-56 min-w-56 bg-card px-4 py-3 text-left align-top font-normal border-r"
                    >
                      <span className="grid min-w-0 gap-1">
                        <span
                          className="line-clamp-2 font-semibold text-foreground"
                          title={row.request.title}
                        >
                          <span className="font-mono text-[11px] font-normal text-muted-foreground tabular-nums">
                            {requestRef(row.request.id)}
                          </span>{" "}
                          {row.item.description}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                          <span className="truncate">{row.request.title}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {dateFormat.format(new Date(row.request.createdAt))}
                          </span>
                        </span>
                      </span>
                    </th>
                    {columns.map((c) => {
                      const o = board.orgs.find((x) => x.org.id === c.org.id);
                      return (
                        <td
                          key={c.org.id}
                          className={cn(COL_LINE, "px-2 py-3 align-top")}
                        >
                          {o ? (
                            <MatrixCell
                              org={o}
                              row={row}
                              board={board}
                              status={status}
                              ownOrgId={orgId}
                              eventId={eventId}
                              canAllocate={canAllocate}
                              canCommitOwn={canCommitOwn}
                              canDecide={canDecide}
                              missionStatus={missionStatus}
                              onDecide={(proposal) => setDecision({ proposal })}
                              focusProposal={
                                focusFlow?.orgId === o.org.id &&
                                focusFlow.itemId === row.item.id
                                  ? focusProposal
                                  : null
                              }
                              onFocusDone={onFocusDone}
                            />
                          ) : (
                            <span
                              className="block px-2 text-center text-xs text-muted-foreground/60"
                              title={`${c.org.name} has no ${board.lane.name.toLowerCase()} in ${board.lane.unit} in this event`}
                            >
                              —
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className={STICKY_END + " px-4 py-3 align-top"}>
                      <Fulfilment row={row} board={board} status={status} />
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <nav
        aria-label="Matrix pages"
        className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2.5"
      >
        <p className="font-mono text-xs text-muted-foreground tabular-nums">
          Showing {first}–{last} of {all.length}{" "}
          {all.length === 1 ? "item" : "items"}
          {boards.length > 1 && ` in ${boards.length} categories`}
        </p>
        {pages > 1 && (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              className="rounded-sm"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
              aria-label="Previous page"
            >
              <ChevronLeftIcon aria-hidden="true" />
            </Button>
            {pageNumbers(current, pages).map((n, i) =>
              n === null ? (
                <span
                  key={`gap-${i}`}
                  className="px-1 text-xs text-muted-foreground"
                >
                  …
                </span>
              ) : (
                <Button
                  key={n}
                  variant={n === current ? "outline" : "ghost"}
                  size="icon-sm"
                  className="rounded-sm font-mono text-xs tabular-nums"
                  aria-current={n === current ? "page" : undefined}
                  onClick={() => setPage(n)}
                >
                  {n}
                </Button>
              ),
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              className="rounded-sm"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
              aria-label="Next page"
            >
              <ChevronRightIcon aria-hidden="true" />
            </Button>
          </div>
        )}
      </nav>

      <ConfirmDialog
        open={decision !== null}
        title="Withdraw this proposal?"
        description={`${decision?.proposal.stock.owner.name ?? "The owner"} hasn't answered yet. Withdrawing takes it off their list.`}
        confirmLabel="Withdraw"
        destructive
        pending={withdraw.isPending}
        onClose={() => setDecision(null)}
        onConfirm={decide}
      />
    </div>
  );
}

/** 1 … 4 5 6 … 12: the first, the last, and the pages around the current one. */
function pageNumbers(current: number, pages: number): (number | null)[] {
  const wanted = new Set(
    [1, pages, current - 1, current, current + 1].filter(
      (n) => n >= 1 && n <= pages,
    ),
  );
  const sorted = [...wanted].sort((a, b) => a - b);
  return sorted.flatMap((n, i) =>
    i > 0 && n - sorted[i - 1] > 1 ? [null, n] : [n],
  );
}

function OrgHead({
  org,
  color,
  ownOrgId,
  over,
}: {
  org: EventOrganization;
  color: string;
  ownOrgId: string;
  /** Waiting proposals exceed its stock in some category. */
  over: boolean;
}) {
  return (
    <th
      scope="col"
      className={cn(
        COL_LINE,
        "w-40 min-w-40 px-3.5 pt-4 pb-3 align-top font-normal",
        over && "bg-amber-500/10",
      )}
      // The organization's colour across the whole top of its column, so every column head is the same height.
      style={{ boxShadow: `inset 0 3px 0 ${color}` }}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <EntityAvatar
          url={org.logoUrl}
          id={org.id}
          name={org.name}
          size={18}
          kind="organization"
        />
        <span className="truncate text-[13px] font-semibold text-foreground">
          {org.name}
        </span>
        {org.id === ownOrgId && (
          <span className="shrink-0 font-mono text-[9.5px] tracking-[0.08em] text-muted-foreground uppercase">
            You
          </span>
        )}
        {over && (
          <TriangleAlertIcon
            className="size-3 shrink-0 text-amber-700 dark:text-amber-400"
            aria-label="Waiting proposals exceed its stock"
          />
        )}
      </span>
    </th>
  );
}

/**
 * A category's header row: its name and unit, then in each organization's column what it has left of that category
 * in that unit (left in the event / declared), what waits on it and any overcommitment.
 */
function LaneRow({
  board,
  columns,
  continued,
}: {
  board: Board;
  columns: { org: EventOrganization }[];
  /** The category began on the page before. */
  continued: boolean;
}) {
  const { lane } = board;
  const unit = lane.unit;
  return (
    <tr className="bg-muted/50">
      <th
        scope="rowgroup"
        className="sticky left-0 z-[2] w-56 max-w-56 min-w-56 border-r bg-muted px-4 py-2 text-left font-normal"
      >
        <span className="flex min-w-0 items-center gap-2">
          <CategoryChip code={lane.code} size="sm" />
          <span className="truncate text-[13px] font-semibold text-foreground">
            {lane.name}
          </span>
          <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
            {unit}
            {continued && " · cont."}
          </span>
        </span>
      </th>
      {columns.map((c) => {
        const o = board.orgs.find((x) => x.org.id === c.org.id);
        const over = o ? overCommitted(o) : ZERO;
        return (
          <td
            key={c.org.id}
            className={cn(
              COL_LINE,
              "px-3.5 py-2 align-middle",
              over > ZERO && "bg-amber-500/10",
            )}
          >
            {o ? (
              <span className="grid gap-0.5">
                <span
                  className="font-mono text-[11px] text-muted-foreground tabular-nums"
                  title="Left in the event / declared"
                >
                  {formatQuantity(fromMilli(o.remaining))}/
                  {amount(o.contributed, unit)}
                </span>
                {o.draft > ZERO && over === ZERO && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-foreground">
                    <span
                      className="size-1.5 rounded-full bg-destructive"
                      aria-hidden="true"
                    />
                    {amount(o.draft, unit)} waiting
                  </span>
                )}
                {over > ZERO && (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400"
                    title={`Waiting proposals exceed the stock left by ${amount(over, unit)}`}
                  >
                    <TriangleAlertIcon className="size-3" aria-hidden="true" />
                    {amount(over, unit)} over stock
                  </span>
                )}
              </span>
            ) : (
              <span className="block text-center text-xs text-muted-foreground/50">
                —
              </span>
            )}
          </td>
        );
      })}
      <td className={STICKY_END + " bg-muted px-4 py-2"}>
        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
          {lane.openItems} open
        </span>
      </td>
    </tr>
  );
}

/** A stacked bar: covered elsewhere, each organization's approved then draft part, then the shortfall. */
function Fulfilment({
  row,
  board,
  status,
}: {
  row: BoardItem;
  board: Board;
  status: BoardStatus;
}) {
  const unit = board.lane.unit;
  const parts = board.orgs.flatMap((o) => {
    const flow = flowOf(board, o.org.id, row.item.id);
    if (!flow) return [];
    return [
      status !== "draft" && flow.approved > ZERO
        ? {
            key: `${o.org.id}-a`,
            value: flow.approved,
            style: { backgroundColor: o.color } as CSSProperties,
          }
        : null,
      status !== "approved" && flow.draft > ZERO
        ? {
            key: `${o.org.id}-d`,
            value: flow.draft,
            style: draftStripes(o.color),
          }
        : null,
    ].filter((p) => p !== null);
  });
  const other = coveredElsewhere(row, status);
  const filled = other + parts.reduce((a, p) => a + p.value, ZERO);
  const short = shortfall(row);
  const over = overProposed(row);
  const scale = toNumber(filled > row.target ? filled : row.target) || 1;
  const width = (v: bigint) => `${(toNumber(v) / scale) * 100}%`;

  return (
    <div className="grid gap-1.5">
      <div
        className="flex h-2.5 w-full overflow-hidden rounded-[3px] bg-muted"
        aria-hidden="true"
      >
        {other > ZERO && (
          <span
            className="h-full bg-muted-foreground/45"
            style={{ width: width(other) }}
          />
        )}
        {parts.map((p) => (
          <span
            key={p.key}
            className="h-full"
            style={{ width: width(p.value), ...p.style }}
          />
        ))}
        {short > ZERO && filled < row.target && (
          <span className="h-full flex-1 border border-dashed border-destructive/50 bg-destructive/8" />
        )}
      </div>
      <span className="font-mono text-[11px] whitespace-nowrap text-foreground tabular-nums">
        {amount(filled, unit)} / {amount(row.target, unit)} ·{" "}
        {percent(filled, row.target)}%
      </span>
      {over > ZERO ? (
        <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400">
          <TriangleAlertIcon className="size-3" aria-hidden="true" />
          Drafts exceed need by {amount(over, unit)}
        </span>
      ) : short === ZERO ? (
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
          <CheckIcon className="size-3" aria-hidden="true" />
          {row.allocatable ? "Fully proposed" : "Covered"}
        </span>
      ) : null}
    </div>
  );
}

type CellProps = {
  org: BoardOrg;
  row: BoardItem;
  board: Board;
  status: BoardStatus;
  ownOrgId: string;
  eventId: string;
  canAllocate: boolean;
  /** A participant commits its own stock in its own column (2026-12-14). */
  canCommitOwn: boolean;
  /** The viewer may accept or reject allocations of its own organization's stock. */
  canDecide: boolean;
  missionStatus: ReadonlyMap<string, string>;
  onDecide: (proposal: EventAssignment) => void;
  /** Set when this cell holds the ask to open. */
  focusProposal?: string | null;
  onFocusDone?: () => void;
};

/** One organization × one request: its pills, or "+ Add". Opens the editor. */
function MatrixCell({
  org,
  row,
  board,
  status,
  ownOrgId,
  eventId,
  canAllocate,
  canCommitOwn,
  canDecide,
  missionStatus,
  onDecide,
  focusProposal,
  onFocusDone,
}: CellProps) {
  const [open, setOpen] = useState(false);
  // Open on the focused ask once, and bring the cell into view.
  const [opened, setOpened] = useState<string | null>(null);
  if (focusProposal && opened !== focusProposal) {
    setOpened(focusProposal);
    setOpen(true);
  }
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusProposal)
      trigger.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focusProposal]);
  const change = (next: boolean) => {
    setOpen(next);
    if (!next && focusProposal) onFocusDone?.();
  };
  const flow = flowOf(board, org.org.id, row.item.id);
  const unit = board.lane.unit;
  const approved = flow && status !== "draft" ? flow.approved : ZERO;
  const draft = flow && status !== "approved" ? flow.draft : ZERO;
  const allocates = canAllocate || (canCommitOwn && org.org.id === ownOrgId);
  const canAdd = allocates && row.allocatable && org.remaining > ZERO;
  const warn =
    draft > ZERO && (overCommitted(org) > ZERO || overProposed(row) > ZERO);
  const hasAny = flow && flow.proposals.length > 0;

  if (!hasAny && !canAdd)
    return (
      <span className="block px-2 text-center text-xs text-muted-foreground/60">
        —
      </span>
    );

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger
        ref={trigger}
        aria-label={`${org.org.name} for ${requestRef(row.request.id)} ${row.item.description}: ${approved || draft ? `${approved ? `${amount(approved, unit)} approved` : ""}${approved && draft ? ", " : ""}${draft ? `${amount(draft, unit)} waiting for ${org.org.name}` : ""}` : "add"}`}
        className={cn(
          "flex w-full flex-col items-stretch gap-1 rounded-sm p-1 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
          warn && "ring-1 ring-amber-500/70",
        )}
      >
        {approved > ZERO && (
          <span
            className="inline-flex items-center justify-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold whitespace-nowrap text-white tabular-nums"
            style={{ backgroundColor: org.color }}
          >
            <CheckIcon className="size-3" aria-hidden="true" />
            {amount(approved, unit)}
          </span>
        )}
        {draft > ZERO && (
          <span
            className="inline-flex items-center justify-center gap-1 rounded-full border border-dashed bg-card/80 px-2 py-0.5 font-mono text-[11px] whitespace-nowrap tabular-nums"
            style={{ borderColor: org.color, color: org.color }}
          >
            {warn && (
              <TriangleAlertIcon
                className="size-3 text-amber-600"
                aria-hidden="true"
              />
            )}
            <span
              className="size-1.5 shrink-0 rounded-full bg-destructive"
              aria-hidden="true"
            />
            {amount(draft, unit)}
          </span>
        )}
        {!approved && !draft && (
          <span className="inline-flex items-center justify-center gap-1 rounded-full border border-dotted border-border px-2 py-0.5 text-[11px] text-muted-foreground">
            <PlusIcon className="size-3" aria-hidden="true" />
            {hasAny ? "View" : "Add"}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="center" className="w-80 gap-3 p-4">
        <CellEditor
          board={board}
          org={org}
          row={row}
          missionStatus={missionStatus}
          ownOrgId={ownOrgId}
          eventId={eventId}
          canAllocate={canAllocate}
          canCommitOwn={canCommitOwn}
          canDecide={canDecide}
          initialPiece={focusProposal ?? null}
          onWithdraw={(proposal) => {
            change(false);
            onDecide(proposal);
          }}
          onDone={() => change(false)}
        />
      </PopoverContent>
    </Popover>
  );
}
