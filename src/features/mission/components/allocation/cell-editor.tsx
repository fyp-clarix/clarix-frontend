"use client";

import { Button } from "@/components/ui/button";
import { errorMessage, type EventAssignment } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { formatQuantity, fromMilli, toMilli } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { ArrowRightIcon, CheckIcon, MinusIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import { toast } from "sonner";
import {
  amount,
  draftStripes,
  portionsOf,
  toNumber,
  ZERO,
  type Board,
  type BoardItem,
  type BoardOrg,
  type Portion,
} from "../../lib/allocation-board";
import { useMissionToast } from "../../hooks/use-mission-toast";
import {
  useAcceptAssignment,
  useProposeAssignment,
  useRejectAssignment,
} from "../../queries/allocation";

type CellEditorProps = {
  board: Board;
  org: BoardOrg;
  row: BoardItem;
  /** Mission id → status, to tell delivered portions from ones on the way. */
  missionStatus: ReadonlyMap<string, string>;
  ownOrgId: string;
  eventId: string;
  canAllocate: boolean;
  /** A participant commits its own stock in its own column (2026-12-14). */
  canCommitOwn: boolean;
  /** The viewer may accept or reject allocations of its own organization's stock. */
  canDecide: boolean;
  /** A piece to show first: the ask a notification or chip pointed at. */
  initialPiece?: string | null;
  /** Without the "organization → request" heading: the allocate popover names both itself. */
  bare?: boolean;
  /** A stock line and amount to start from (Sirius's suggestion); the user still presses the button. */
  suggested?: { stockId: string; quantity: string } | null;
  onWithdraw: (proposal: EventAssignment) => void;
  onDone: () => void;
};

const ONE = BigInt(1000);
const NEW = "new";
const OPEN = "open";

/**
 * One organization × one request, as one bar. Every piece already there can be hovered or tapped for its details;
 * − and + (or dragging) set a new piece from this organization, which its own detail card proposes, or for the lead's
 * own stock commits at once. The backend checks every quantity again.
 */
export function CellEditor({
  board,
  org,
  row,
  missionStatus,
  ownOrgId,
  eventId,
  canAllocate,
  canCommitOwn,
  canDecide,
  initialPiece,
  bare,
  suggested,
  onWithdraw,
  onDone,
}: CellEditorProps) {
  const propose = useProposeAssignment(ownOrgId, eventId);
  const missionToast = useMissionToast();
  const unit = board.lane.unit;
  // An organization never proposes to itself: its own stock is committed at once.
  const own = org.org.id === ownOrgId;
  const stocks = org.contributions.filter(
    (c) => toMilli(c.remainingQuantity) > ZERO,
  );
  const [stockId, setStockId] = useState(
    () =>
      stocks.find((c) => c.id === suggested?.stockId)?.id ??
      stocks.toSorted((a, b) =>
        Number(toMilli(b.remainingQuantity) - toMilli(a.remainingQuantity)),
      )[0]?.id ??
      "",
  );
  const [quantity, setQuantity] = useState(() =>
    suggested && stocks.some((c) => c.id === suggested.stockId)
      ? toMilli(suggested.quantity)
      : ZERO,
  );
  // Until the amount is first set, the handle nudges along the bar: the only hint that it drags.
  const [touched, setTouched] = useState(false);
  const [active, setActive] = useState<string | null>(initialPiece ?? null);
  const stock = stocks.find((c) => c.id === stockId);

  const portions = portionsOf(board, row, missionStatus);
  // Waiting proposals count too, on the item and on the stock: no more than either can still take.
  const itemRoom = row.available - row.draft;
  const stockRoom =
    (stock ? toMilli(stock.remainingQuantity) : ZERO) -
    (org.waitingByStock.get(stockId) ?? ZERO);
  const room = itemRoom < stockRoom ? itemRoom : stockRoom;
  // The lead allocates in every column; a participant only commits its own stock (2026-12-14).
  const allocates = canAllocate || (canCommitOwn && own);
  const max = allocates && row.allocatable && room > ZERO ? room : ZERO;
  // Never more than there is room for, whatever it started from (adjusted during render, not in an effect).
  if (quantity > max) setQuantity(max);
  const filled = portions.reduce((a, p) => a + p.value, ZERO);
  const open =
    row.target > filled + quantity ? row.target - filled - quantity : ZERO;
  const shown = active ?? (quantity > ZERO ? NEW : null);

  const set = (milli: bigint) => {
    setQuantity(milli < ZERO ? ZERO : milli > max ? max : milli);
    setActive(null);
    setTouched(true);
  };

  async function submit() {
    if (quantity === ZERO || !stock) return;
    try {
      const created = await propose.mutateAsync({
        stockContributionId: stock.id,
        itemId: row.item.id,
        quantity: fromMilli(quantity),
      });
      missionToast(
        created.missionId
          ? "Committed. The mission is ready for your volunteers."
          : `Proposed to ${created.stock.owner.name}.`,
        created.missionId,
      );
      setQuantity(ZERO);
      onDone();
    } catch (error) {
      toast.error(
        errorMessage(
          error,
          `Couldn't ${own ? "commit" : "propose"}. Try again.`,
        ),
      );
    }
  }

  const scale =
    toNumber(row.target > filled + quantity ? row.target : filled + quantity) ||
    1;
  const pct = (v: bigint) => (toNumber(v) / scale) * 100;
  type Piece = { key: string; value: bigint; from: bigint; portion?: Portion };
  const pieces: Piece[] = [];
  let at = ZERO;
  for (const portion of portions) {
    pieces.push({ key: portion.key, value: portion.value, from: at, portion });
    at += portion.value;
  }
  if (quantity > ZERO) pieces.push({ key: NEW, value: quantity, from: filled });
  if (open > ZERO)
    pieces.push({ key: OPEN, value: open, from: filled + quantity });
  const activePiece = pieces.find((p) => p.key === shown);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      {!bare && (
        <div className="grid gap-1">
          <p className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: org.color }}
              aria-hidden="true"
            />
            <span className="truncate">{org.org.name}</span>
            {own && (
              <span className="shrink-0 font-mono text-[10px] tracking-[0.08em] uppercase">
                You
              </span>
            )}
            <ArrowRightIcon className="size-3 shrink-0" aria-hidden="true" />
          </p>
          <p className="text-sm leading-snug font-semibold text-foreground">
            {row.request.title}
          </p>
        </div>
      )}

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="shrink-0 rounded-full"
          aria-label="Less"
          disabled={quantity === ZERO}
          onClick={() => set(quantity - ONE)}
        >
          <MinusIcon aria-hidden="true" />
        </Button>

        <div className="relative h-5 min-w-0 flex-1 rounded-[3px] has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring">
          <div className="flex h-full gap-0.5">
            {pieces.map((piece) => {
              // Grown by value so the gaps between pieces never push the bar past its width.
              const style: CSSProperties = {
                flex: `${toNumber(piece.value)} 1 0%`,
              };
              let className = "";
              let label: string;
              const p = piece.portion;
              if (piece.key === OPEN) {
                className = "bg-muted";
                label = `${amount(piece.value, unit)} still needed`;
              } else if (!p) {
                Object.assign(style, {
                  backgroundColor: org.color,
                  boxShadow:
                    "inset 0 0 0 1.5px color-mix(in oklab, white 70%, transparent)",
                });
                label = `New: ${amount(piece.value, unit)}`;
              } else {
                if (p.kind === "elsewhere")
                  className = "bg-muted-foreground/45";
                else if (p.kind === "committed")
                  // Striped is committed and on the way, as on the item's bar.
                  Object.assign(
                    style,
                    draftStripes(
                      p.org?.color ?? "var(--color-muted-foreground)",
                    ),
                  );
                else
                  Object.assign(style, {
                    backgroundColor: p.org?.color,
                    // A proposal still waiting is faint.
                    opacity: p.kind === "completed" ? 1 : 0.4,
                  });
                label = `${p.org?.org.name ?? "Other help"}: ${amount(p.value, unit)}, ${STATE[p.kind].toLowerCase()}`;
              }
              return (
                <button
                  key={piece.key}
                  type="button"
                  aria-label={label}
                  aria-pressed={shown === piece.key}
                  onPointerEnter={() => setActive(piece.key)}
                  onFocus={() => setActive(piece.key)}
                  onClick={() => setActive(piece.key)}
                  className={cn(
                    "relative h-full min-w-1 rounded-[2px] transition-[width,filter] duration-100 first:rounded-l-[3px] last:rounded-r-[3px] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                    shown === piece.key &&
                      "outline-2 outline-offset-1 outline-foreground/60",
                    className,
                  )}
                  style={style}
                />
              );
            })}
          </div>
          {max > ZERO && (
            <>
              {/* The handle: where the new piece ends. Drag anywhere in the room left to set it. */}
              <span
                className={cn(
                  "pointer-events-none absolute top-1/2 z-[1] size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card shadow-sm",
                  !touched &&
                    "motion-safe:animate-[allocate-nudge_1.6s_ease-in-out_infinite]",
                )}
                style={{
                  left: `${pct(filled + quantity)}%`,
                  backgroundColor: org.color,
                }}
                aria-hidden="true"
              />
              <input
                type="range"
                min={0}
                max={toNumber(max)}
                step={1}
                value={Math.min(toNumber(quantity), toNumber(max))}
                onChange={(e) => {
                  const raw = Number(e.target.value);
                  set(
                    raw >= toNumber(max) ? max : BigInt(Math.round(raw)) * ONE,
                  );
                }}
                aria-label={`New amount in ${unit}`}
                aria-valuetext={amount(quantity, unit)}
                className="absolute inset-y-[-6px] z-[2] cursor-ew-resize opacity-0"
                style={{ left: `${pct(filled)}%`, width: `${pct(max)}%` }}
              />
            </>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="shrink-0 rounded-full"
          aria-label="More"
          disabled={quantity >= max}
          onClick={() => set(quantity + ONE)}
        >
          <PlusIcon aria-hidden="true" />
        </Button>
      </div>

      {/* The tooltip: the hovered or tapped piece, its arrow pointing at it. */}
      <div
        className="relative rounded-sm border border-border bg-popover px-3 py-2.5 shadow-xs"
        aria-live="polite"
      >
        {activePiece && (
          <span
            className="absolute -top-[5px] size-2.5 -translate-x-1/2 rotate-45 border-t border-l border-border bg-popover"
            // The bar runs between the two 2rem buttons and their 0.5rem gaps.
            style={{
              left: `calc(2.5rem + (100% - 5rem) * ${(toNumber(activePiece.from) + toNumber(activePiece.value) / 2) / scale})`,
            }}
            aria-hidden="true"
          />
        )}
        {!activePiece ? (
          <Line>
            <span className="text-muted-foreground">
              <span className="font-mono text-foreground tabular-nums">
                {formatQuantity(fromMilli(filled))}
              </span>
              /{amount(row.target, unit)}
            </span>
            <span className="text-muted-foreground">
              {max > ZERO
                ? own
                  ? "Drag or + to commit"
                  : "Drag or + to propose"
                : !allocates
                  ? canCommitOwn
                    ? "Only the lead proposes other organizations' stock"
                    : "Only coordinators allocate, while the event is active"
                  : !row.allocatable
                    ? "Fully covered"
                    : itemRoom <= ZERO
                      ? "Covered once the waiting asks are accepted"
                      : !stocks.length
                        ? "No stock of this kind left"
                        : "This stock is all given or waiting"}
            </span>
          </Line>
        ) : activePiece.key === NEW ? (
          <div className="grid gap-2">
            <Line>
              <span
                className="font-mono font-semibold tabular-nums"
                style={{ color: org.color }}
              >
                +{amount(quantity, unit)}
              </span>
              <span className="text-muted-foreground">
                {own ? "Commits now as a mission" : `Waits for ${org.org.name}`}
              </span>
            </Line>
            {stocks.length > 1 && (
              <div
                role="radiogroup"
                aria-label="From"
                className="flex flex-wrap gap-1"
              >
                {stocks.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={c.id === stockId}
                    onClick={() => {
                      setStockId(c.id);
                      setQuantity(ZERO);
                    }}
                    className={cn(
                      "rounded-full border px-2 py-px text-[11px] focus-visible:outline-2 focus-visible:outline-ring",
                      c.id === stockId
                        ? "border-foreground font-medium text-foreground"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {c.inventory.name}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <Button
                size="xs"
                className="rounded-sm"
                disabled={propose.isPending}
                onClick={() => void submit()}
              >
                {propose.isPending
                  ? own
                    ? "Committing…"
                    : "Proposing…"
                  : own
                    ? "Commit"
                    : "Propose"}
              </Button>
              {quantity < max && (
                <Button
                  size="xs"
                  variant="ghost"
                  className="rounded-sm"
                  onClick={() => set(max)}
                >
                  Max
                </Button>
              )}
              <Button
                size="xs"
                variant="ghost"
                className="ml-auto rounded-sm"
                onClick={() => set(ZERO)}
              >
                Clear
              </Button>
            </div>
          </div>
        ) : activePiece.key === OPEN ? (
          <Line>
            <span className="font-mono tabular-nums">
              {amount(activePiece.value, unit)}
            </span>
            <span className="text-muted-foreground">Still needed</span>
          </Line>
        ) : (
          activePiece.portion && (
            <PortionDetail
              portion={activePiece.portion}
              unit={unit}
              canWithdraw={canAllocate}
              onWithdraw={onWithdraw}
              ownOrgId={ownOrgId}
              canDecide={canDecide}
              onDecided={onDone}
            />
          )
        )}
      </div>
    </div>
  );
}

function Line({ children }: { children: ReactNode }) {
  return (
    <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
      {children}
    </p>
  );
}

const STATE = {
  completed: "Completed",
  committed: "Committed",
  proposing: "Proposing",
  elsewhere: "Covered",
} as const;

function PortionDetail({
  portion,
  unit,
  canWithdraw,
  onWithdraw,
  ownOrgId,
  canDecide,
  onDecided,
}: {
  portion: Portion;
  unit: string;
  canWithdraw: boolean;
  onWithdraw: (p: EventAssignment) => void;
  ownOrgId: string;
  canDecide: boolean;
  onDecided: () => void;
}) {
  const { kind, org, proposal } = portion;

  // The lead asked for the viewer's own stock: its coordinators answer here.
  if (
    kind === "proposing" &&
    proposal &&
    proposal.stock.owner.id === ownOrgId
  ) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="grid gap-0.5">
          <span className="font-mono font-semibold tabular-nums">
            {amount(portion.value, unit)}
          </span>
          <span className="text-muted-foreground">
            The lead asks for your {proposal.stock.inventory.name}
          </span>
        </span>
        {canDecide ? (
          <OwnerDecision
            orgId={ownOrgId}
            proposal={proposal}
            onDecided={onDecided}
          />
        ) : (
          <span className="text-muted-foreground">Coordinators decide</span>
        )}
      </div>
    );
  }

  // A waiting proposal says only that, with Withdraw for the lead who made it.
  if (kind === "proposing" && proposal) {
    return (
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="grid gap-0.5">
          <span className="font-mono font-semibold tabular-nums">
            {amount(portion.value, unit)}
          </span>
          <span className="text-muted-foreground">Waiting for proposal</span>
        </span>
        {canWithdraw && (
          <Button
            size="xs"
            variant="outline"
            className="shrink-0 rounded-sm"
            onClick={() => onWithdraw(proposal)}
          >
            Withdraw
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-1.5">
      <Line>
        <span className="inline-flex min-w-0 items-center gap-1.5">
          {org && (
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: org.color }}
              aria-hidden="true"
            />
          )}
          <span className="font-mono font-semibold tabular-nums">
            {amount(portion.value, unit)}
          </span>
          <span className="truncate text-muted-foreground">
            {org?.org.name ?? "other help"}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-foreground">
          {kind === "completed" && (
            <CheckIcon className="size-3" aria-hidden="true" />
          )}
          {STATE[kind]}
        </span>
      </Line>
      {kind === "committed" && proposal?.missionId && (
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="font-mono tabular-nums">
            {dateFormat.format(new Date(proposal.createdAt))}
          </span>
          <Link
            href={`/missions/${proposal.missionId}`}
            className="ml-auto inline-flex items-center gap-1 underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
          >
            Mission
            <ArrowRightIcon className="size-3" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}

/** Accept (the stock leaves and a mission starts) or reject a proposal for the viewer's own stock. */
export function OwnerDecision({
  orgId,
  proposal,
  onDecided,
}: {
  orgId: string;
  proposal: EventAssignment;
  onDecided: () => void;
}) {
  const accept = useAcceptAssignment(orgId);
  const missionToast = useMissionToast();
  const reject = useRejectAssignment(orgId);
  const pending = accept.isPending || reject.isPending;

  async function decide(choice: "accept" | "reject") {
    try {
      if (choice === "accept") {
        const accepted = await accept.mutateAsync(proposal.id);
        missionToast(
          "Accepted. The mission is ready for your volunteers.",
          accepted.missionId,
        );
      } else {
        await reject.mutateAsync(proposal.id);
        toast.success("Rejected. The lead can ask again.");
      }
      onDecided();
    } catch (error) {
      toast.error(
        errorMessage(error, "Couldn't record your decision. Try again."),
      );
    }
  }

  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <Button
        size="xs"
        variant="outline"
        className="rounded-sm"
        disabled={pending}
        onClick={() => void decide("reject")}
      >
        Reject
      </Button>
      <Button
        size="xs"
        className="rounded-sm"
        disabled={pending}
        onClick={() => void decide("accept")}
      >
        <CheckIcon aria-hidden="true" />
        Accept
      </Button>
    </span>
  );
}
