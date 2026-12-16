"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { Button } from "@/components/ui/button";
import type { EventAssignment } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ChevronDownIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  amount,
  portionsOf,
  type Board,
  type BoardItem,
} from "../../../lib/allocation-board";
import { OwnerDecision } from "../cell-editor";

// Lines shown before the rest fold behind "N more".
const FOLD = 3;

type ProposalStripProps = {
  rows: { board: Board; row: BoardItem }[];
  missionStatus: ReadonlyMap<string, string>;
  /** The viewer's organization. */
  orgId: string;
  /** The lead sees, and may withdraw, what it proposed to others. */
  canAllocate: boolean;
  /** The viewer may accept or reject asks for its own organization's stock. */
  canDecide: boolean;
  /** The ask a notification linked to: marked and brought into view. */
  focusProposal: string | null;
  /** The proposal under the pointer or focus: its item, amount and its organization's colour. */
  onPoint: (
    at: { itemId: string; value: bigint; color: string } | null,
  ) => void;
  onWithdraw: (proposal: EventAssignment) => void;
};

/**
 * On top of a request's items (2026-12-16): the proposals still waiting on it, one line each. Received ones ask for
 * the viewer's own stock and are answered here; sent ones are the lead's asks to other organizations, which it may
 * withdraw. Pointing at a line shows, pulsing, what it would add to its item's bar. Three lines show; more fold behind a
 * toggle and then scroll, so many proposals never push the items away. Nothing waiting, nothing drawn.
 */
export function ProposalStrip({
  rows,
  missionStatus,
  orgId,
  canAllocate,
  canDecide,
  focusProposal,
  onPoint,
  onWithdraw,
}: ProposalStripProps) {
  const asks = rows.flatMap(({ board, row }) =>
    portionsOf(board, row, missionStatus).flatMap((p) =>
      p.kind === "proposing" && p.proposal
        ? [{ portion: p, proposal: p.proposal, board, row }]
        : [],
    ),
  );
  const received = asks.filter((a) => a.proposal.stock.owner.id === orgId);
  const sent = canAllocate
    ? asks.filter((a) => a.proposal.stock.owner.id !== orgId)
    : [];
  const all = [...received, ...sent];

  // A linked ask beyond the fold opens the rest.
  const linkedAt = all.findIndex((a) => a.proposal.id === focusProposal);
  const [open, setOpen] = useState(linkedAt >= FOLD);
  const shown = open ? all : all.slice(0, FOLD);

  const focused = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (focusProposal)
      focused.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focusProposal]);

  if (!all.length) return null;

  return (
    <div className="border-b border-border bg-muted/40">
      <ul
        aria-label="Proposals waiting on this request"
        className={cn(
          "divide-y divide-border/60",
          open && "max-h-52 overflow-y-auto",
        )}
        onPointerLeave={() => onPoint(null)}
      >
        {shown.map(({ portion, proposal, board, row }) => {
          const mine = proposal.stock.owner.id === orgId;
          const Icon = mine ? ArrowDownLeftIcon : ArrowUpRightIcon;
          const point = () =>
            onPoint({
              itemId: row.item.id,
              value: portion.value,
              color: portion.org?.color ?? "var(--muted-foreground)",
            });
          return (
            <li
              key={proposal.id}
              ref={proposal.id === focusProposal ? focused : undefined}
              onPointerEnter={point}
              onFocus={point}
              onBlur={() => onPoint(null)}
              className={cn(
                "flex min-w-0 items-center gap-2.5 px-4 py-1.5 transition-colors hover:bg-muted",
                proposal.id === focusProposal &&
                  "bg-primary/8 motion-safe:animate-[pulse_1.2s_ease-in-out_2]",
              )}
            >
              <span
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full",
                  mine
                    ? "bg-destructive/15 text-destructive"
                    : "bg-muted text-muted-foreground",
                )}
                role="img"
                aria-label={mine ? "Received" : "Sent"}
                title={mine ? "Received" : "Sent"}
              >
                <Icon className="size-3" aria-hidden="true" />
              </span>
              <EntityAvatar
                url={proposal.stock.owner.logoUrl}
                id={proposal.stock.owner.id}
                name={proposal.stock.owner.name}
                size={20}
                kind="organization"
                className="rounded-full"
              />
              <span className="min-w-0 flex-1 truncate text-[12.5px] text-foreground">
                <span className="font-mono font-semibold tabular-nums">
                  {amount(portion.value, board.lane.unit)}
                </span>{" "}
                <span className="text-muted-foreground">
                  {mine
                    ? "of your stock for"
                    : `from ${proposal.stock.owner.name} for`}
                </span>{" "}
                {row.item.description}
              </span>
              {mine ? (
                canDecide && (
                  <OwnerDecision
                    orgId={orgId}
                    proposal={proposal}
                    onDecided={() => onPoint(null)}
                  />
                )
              ) : (
                <Button
                  size="xs"
                  variant="outline"
                  className="shrink-0 rounded-sm"
                  onClick={() => onWithdraw(proposal)}
                >
                  Withdraw
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {all.length > FOLD && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex w-full items-center justify-center gap-1 border-t border-border/60 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          {open ? "Show fewer" : `${all.length - FOLD} more`}
          <ChevronDownIcon
            className={cn(
              "size-3.5 transition-transform",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>
      )}
    </div>
  );
}
