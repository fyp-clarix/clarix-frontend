"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import type { EventAssignment } from "@/lib/api";
import { formatQuantity, fromMilli, toMilli } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { useState } from "react";
import {
  stockRoom,
  toNumber,
  ZERO,
  type Board,
  type BoardItem,
  type BoardOrg,
} from "../../../lib/allocation-board";
import { CellEditor } from "../cell-editor";

type AllocatePopoverProps = {
  board: Board;
  row: BoardItem;
  /** Organizations whose stock the viewer may allocate here, each with something left. */
  sources: BoardOrg[];
  missionStatus: ReadonlyMap<string, string>;
  ownOrgId: string;
  eventId: string;
  canAllocate: boolean;
  canCommitOwn: boolean;
  canDecide: boolean;
  onWithdraw: (proposal: EventAssignment) => void;
  onDone: () => void;
};

/**
 * The one allocate popover (2026-12-16), opened from the empty part of an item's bar: pick whose stock (each picture
 * is ringed by what it has left), then set the amount on that organization's editor bar. The viewer's own stock starts
 * picked and commits at once; another organization's becomes a proposal its coordinators answer.
 */
export function AllocatePopover({
  board,
  row,
  sources,
  ownOrgId,
  onDone,
  ...editor
}: AllocatePopoverProps) {
  // The viewer's own first, then whoever has the most left.
  const orgs = sources.toSorted(
    (a, b) =>
      Number(b.org.id === ownOrgId) - Number(a.org.id === ownOrgId) ||
      Number(b.remaining - a.remaining),
  );
  /** An organization's stock line with the most still free. */
  const lineOf = (o: BoardOrg) =>
    o.contributions
      .filter((c) => toMilli(c.remainingQuantity) > ZERO)
      .toSorted((a, b) => Number(stockRoom(o, b) - stockRoom(o, a)))[0];

  const [pickedId, setPickedId] = useState(orgs[0]?.org.id ?? "");
  const picked = orgs.find((o) => o.org.id === pickedId) ?? orgs[0];
  if (!picked) return null;

  return (
    <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-3.5">
      <p className="line-clamp-2 text-sm leading-snug font-semibold text-foreground">
        {row.item.description}
      </p>

      {/* Whose stock: a card each, its picture ringed by what that stock still has. */}
      <ul
        className={cn("grid gap-1.5", orgs.length > 1 && "grid-cols-2")}
        aria-label="Whose stock"
      >
        {orgs.map((o) => {
          const stock = lineOf(o);
          const total = stock ? toMilli(stock.contributedQuantity) : ZERO;
          const free = stock ? stockRoom(o, stock) : ZERO;
          const isPicked = o.org.id === picked.org.id;
          const share = total > ZERO ? toNumber(free) / toNumber(total) : 0;
          const R = 16.5;
          const C = 2 * Math.PI * R;
          return (
            <li key={o.org.id} className="min-w-0">
              <button
                type="button"
                aria-pressed={isPicked}
                title={o.org.name}
                onClick={() => setPickedId(o.org.id)}
                className={cn(
                  "flex w-full min-w-0 items-center gap-2 rounded-md border border-border px-2 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
                  isPicked && "border-foreground bg-muted",
                )}
              >
                <span className="relative grid size-9 shrink-0 place-items-center">
                  <svg
                    viewBox="0 0 36 36"
                    className="absolute inset-0 -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="18"
                      cy="18"
                      r={R}
                      fill="none"
                      strokeWidth="3"
                      className="stroke-border"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r={R}
                      fill="none"
                      strokeWidth="3"
                      strokeLinecap="round"
                      stroke={o.color}
                      strokeDasharray={`${Math.max(0, share) * C} ${C}`}
                    />
                  </svg>
                  <EntityAvatar
                    url={o.org.logoUrl}
                    id={o.org.id}
                    name={o.org.name}
                    size={24}
                    kind="organization"
                    className="relative rounded-full"
                  />
                </span>
                <span className="grid min-w-0">
                  <span className="truncate text-[12.5px] leading-tight text-foreground">
                    {o.org.id === ownOrgId ? "Your stock" : o.org.name}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {formatQuantity(fromMilli(free))} left
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* That organization's bar: every piece already there, and the new one set by −, + or dragging. */}
      <CellEditor
        key={picked.org.id}
        bare
        board={board}
        org={picked}
        row={row}
        ownOrgId={ownOrgId}
        onDone={onDone}
        {...editor}
      />
    </div>
  );
}
