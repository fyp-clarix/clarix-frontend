"use client";

import { requestRef } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ArrowUpRightIcon, ChevronLeftIcon } from "lucide-react";
import { useState } from "react";
import { draftStripes, type RequestGroup } from "../../../lib/allocation-board";
import { ItemRow, type RowShared } from "./item-row";
import { ProposalStrip } from "./proposal-strip";

type RequestPaneProps = {
  group: RequestGroup | null;
  /** Opens the request's details window. */
  onView: (requestId: string) => void;
  /** On a phone, back to the list. */
  onBack: () => void;
  /** An ask a notification linked to: marked among the proposals on top. */
  focusProposal: string | null;
  className?: string;
} & Omit<RowShared, "lens" | "onHoverOrg" | "glow">;

/**
 * The picked request, kept to what allocating needs: its ID and title, a link to its details window, the proposals
 * still waiting on it, and one tall bar per item that fills with who covers it. Hovering an organization's stretch on
 * any bar lights its stretches on every bar here.
 */
export function RequestPane({
  group,
  onView,
  onBack,
  focusProposal,
  className,
  ...shared
}: RequestPaneProps) {
  const [lens, setLens] = useState<string | null>(null);
  const [glow, setGlow] = useState<RowShared["glow"]>(null);

  if (!group)
    return (
      <p
        className={cn(
          "rounded-sm border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground",
          className,
        )}
      >
        Pick a request to see who covers it.
      </p>
    );

  const { request, rows } = group;
  return (
    <section
      aria-label={request.title}
      className={cn(
        "min-w-0 overflow-hidden rounded-sm border border-border bg-card",
        className,
      )}
    >
      <button
        type="button"
        onClick={onBack}
        className="flex w-full items-center gap-1 border-b border-border px-3 py-2 text-[12px] text-muted-foreground hover:text-foreground md:hidden"
      >
        <ChevronLeftIcon className="size-3.5" aria-hidden="true" />
        All requests
      </button>
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <h3 className="min-w-0 text-sm leading-snug font-semibold text-foreground">
          <span className="mr-2 font-mono text-[11px] font-normal text-muted-foreground tabular-nums">
            {requestRef(request.id)}
          </span>
          {request.title}
        </h3>
        <button
          type="button"
          onClick={() => onView(request.id)}
          className="inline-flex shrink-0 items-center gap-1 rounded-sm px-2 py-1 text-[12px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          Details
          <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
        </button>
      </header>

      <ProposalStrip
        rows={rows}
        missionStatus={shared.missionStatus}
        orgId={shared.orgId}
        canAllocate={shared.canAllocate}
        canDecide={shared.canDecide}
        focusProposal={focusProposal}
        onPoint={setGlow}
        onWithdraw={shared.onWithdraw}
      />

      {rows.length ? (
        <ul className="divide-y divide-border/70">
          {rows.map(({ board, row }) => (
            <ItemRow
              key={row.item.id}
              board={board}
              row={row}
              lens={lens}
              onHoverOrg={setLens}
              glow={glow}
              {...shared}
            />
          ))}
        </ul>
      ) : null}
      {rows.length ? (
        // What the bars' fills mean.
        <ul
          aria-label="Bar legend"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-5 py-2 text-[11px] text-muted-foreground"
        >
          {(
            [
              ["Delivered", { backgroundColor: "var(--muted-foreground)" }],
              ["Committed", draftStripes("var(--muted-foreground)")],
              [
                "Proposed (on hover)",
                { backgroundColor: "var(--muted-foreground)", opacity: 0.25 },
              ],
              ["Still short", undefined],
            ] as const
          ).map(([label, style]) => (
            <li key={label} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-5 rounded-[2px] border border-foreground/15 bg-muted"
                aria-hidden="true"
              >
                <span className="block size-full" style={style} />
              </span>
              {label}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-8 text-center text-sm text-muted-foreground">
          Nothing to allocate on this request: it asks for funds only, or its
          items are closed.
        </p>
      )}
    </section>
  );
}
