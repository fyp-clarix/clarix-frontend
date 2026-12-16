"use client";

import { CategoryChip } from "@/components/display/category-chip";
import type { EventAssignment } from "@/lib/api";
import { formatQuantity, fromMilli } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { TriangleAlertIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import {
  amount,
  overProposed,
  percent,
  portionsOf,
  ZERO,
  type Board,
  type BoardItem,
} from "../../../lib/allocation-board";
import { AllocatePopover } from "./allocate-popover";
import { CoverageBar } from "./coverage-bar";

export type RowShared = {
  /** The organization to keep lit across the pane. */
  lens: string | null;
  onHoverOrg: (orgId: string | null) => void;
  /** The viewer's organization. */
  orgId: string;
  eventId: string;
  canAllocate: boolean;
  /** A participant commits its own stock (2026-12-14). */
  canCommitOwn: boolean;
  /** The viewer may accept or reject allocations of its own organization's stock. */
  canDecide: boolean;
  /** Mission id → status, so delivered portions are told from ones on the way. */
  missionStatus: ReadonlyMap<string, string>;
  /** The proposal pointed at above the items: what it would add shows, pulsing, on its item's bar. */
  glow: { itemId: string; value: bigint; color: string } | null;
  /** A request item to bring into view. */
  focusItem: string | null;
  onWithdraw: (proposal: EventAssignment) => void;
};

/**
 * One request item (2026-12-16): what it is and how full on one line, then a tall bar that fills with each
 * organization's part, its picture on it; the empty part carries the "+" that allocates.
 */
export function ItemRow({
  board,
  row,
  lens,
  onHoverOrg,
  orgId,
  eventId,
  canAllocate,
  canCommitOwn,
  canDecide,
  missionStatus,
  glow,
  focusItem,
  onWithdraw,
}: { board: Board; row: BoardItem } & RowShared) {
  const unit = board.lane.unit;
  // Proposals still waiting stay off the bar: they show on top of the pane, and on the bar only while pointed at.
  const portions = portionsOf(board, row, missionStatus).filter(
    (p) => p.kind !== "proposing",
  );
  const filled = portions.reduce((a, p) => a + p.value, ZERO);
  const over = overProposed(row);

  const here = focusItem === row.item.id;
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (here)
      ref.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [here]);

  const sources = board.orgs.filter(
    (o) =>
      (canAllocate || (canCommitOwn && o.org.id === orgId)) &&
      row.allocatable &&
      o.remaining > ZERO,
  );

  return (
    <li
      ref={ref}
      className={cn(
        "grid min-w-0 gap-2 px-5 py-4",
        here && "bg-primary/5 motion-safe:animate-[pulse_1.2s_ease-in-out_2]",
      )}
    >
      <div className="flex min-w-0 items-end justify-between gap-4">
        <p className="flex min-w-0 items-center gap-2.5">
          <CategoryChip code={board.lane.code} size="sm" />
          <span className="min-w-0 text-sm leading-snug font-medium text-foreground">
            {row.item.description}
          </span>
        </p>
        <p className="flex shrink-0 items-baseline gap-2.5 whitespace-nowrap">
          {over > ZERO && (
            <TriangleAlertIcon
              className="size-3.5 self-center text-amber-700 dark:text-amber-400"
              aria-label={`Proposals exceed the need by ${amount(over, unit)}`}
            />
          )}
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {formatQuantity(fromMilli(filled))} / {amount(row.target, unit)}
          </span>
          <span className="font-heading text-2xl leading-none text-foreground tabular-nums">
            {percent(filled, row.target)}%
          </span>
        </p>
      </div>

      <CoverageBar
        portions={portions}
        target={row.target}
        short={row.target > filled ? row.target - filled : ZERO}
        unit={unit}
        lens={lens}
        onHoverOrg={onHoverOrg}
        ghost={glow?.itemId === row.item.id ? glow : null}
        allocate={
          sources.length > 0
            ? (close) => (
                <AllocatePopover
                  board={board}
                  row={row}
                  sources={sources}
                  missionStatus={missionStatus}
                  ownOrgId={orgId}
                  eventId={eventId}
                  canAllocate={canAllocate}
                  canCommitOwn={canCommitOwn}
                  canDecide={canDecide}
                  onWithdraw={(proposal) => {
                    close();
                    onWithdraw(proposal);
                  }}
                  onDone={close}
                />
              )
            : undefined
        }
      />
    </li>
  );
}
