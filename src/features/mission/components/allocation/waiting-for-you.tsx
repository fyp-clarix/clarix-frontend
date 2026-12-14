"use client";

import type { EventAssignment } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ArrowRightIcon } from "lucide-react";
import { portion } from "../../lib/units";
import { useOwnerAssignments } from "../../queries/allocation";

type WaitingForYouProps = {
  orgId: string;
  eventId: string;
  /** The ask the matrix has open, marked here too. */
  focusId?: string | null;
  /** Opens the ask's cell in the matrix, where its owner accepts or rejects it. */
  onOpen: (proposal: EventAssignment) => void;
};

/**
 * One line naming what the lead asked of this organization's stock in this event (2026-12-14). Each ask is a chip
 * that opens its cell in the matrix: the decision lives in one place, the cell's card. Hidden when nothing waits.
 */
export function WaitingForYou({
  orgId,
  eventId,
  focusId,
  onOpen,
}: WaitingForYouProps) {
  // The owner's list spans events; one page covers what an organization realistically has waiting.
  const proposals = useOwnerAssignments(orgId, {
    status: "PROPOSED",
    pageSize: 100,
  });
  const here = (proposals.data?.items ?? []).filter(
    (p) => p.event.id === eventId,
  );
  if (!here.length) return null;

  return (
    <div
      role="region"
      aria-label="Asks for your stock"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-sm border border-border bg-card px-3 py-2"
    >
      <span className="inline-flex shrink-0 items-center gap-2 text-[13px] font-semibold text-foreground">
        <span
          className="size-2 rounded-full bg-destructive"
          aria-hidden="true"
        />
        {here.length === 1 ? "1 ask" : `${here.length} asks`} for your stock
      </span>
      <ul className="flex min-w-0 flex-1 flex-wrap gap-1.5">
        {here.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => onOpen(p)}
              aria-pressed={p.id === focusId}
              className={cn(
                "inline-flex max-w-72 items-center gap-1.5 rounded-full border border-dashed border-border px-2.5 py-0.5 text-xs transition-colors hover:border-foreground/40 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
                p.id === focusId && "border-solid border-foreground bg-muted",
              )}
            >
              <span className="font-mono font-semibold whitespace-nowrap tabular-nums">
                {portion(p.quantity, p.item.unit)}
              </span>
              <span className="truncate text-muted-foreground">
                {p.stock.inventory.name}
                <ArrowRightIcon
                  className="mx-1 inline size-3"
                  aria-hidden="true"
                />
                {p.item.request.title}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
