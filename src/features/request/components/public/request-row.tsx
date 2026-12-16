"use client";

import { CategoryChip } from "@/components/display/category-chip";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { LiveFlashLi } from "@/components/display/live-flash-li";
import { ProgressBar } from "@/components/display/progress-bar";
import { StatusLabel } from "@/features/event/components/status-label";
import type { PublicRequest } from "@/lib/api";
import { formatQuantity, plural } from "@/lib/quantity";
import { displayUnit } from "@/lib/token-amount";
import { ArrowRightIcon, MapPinIcon } from "lucide-react";
import { REQUEST_STATUS } from "../../constants";
import { hasNeed, progressShares, requestShares } from "../../lib/progress";
import { YourRequest } from "./request-card";

const SHOWN = 4;

/**
 * A request as one full-width row in a list: who asked, title, place and how many items are still open, then a small
 * bar per item (the first four). The whole row opens the request.
 */
export function RequestRow({
  request,
  own = false,
  onOpen,
}: {
  request: PublicRequest;
  /** The viewer manages it: labelled, and it opens the request's editor page instead of the window. */
  own?: boolean;
  onOpen: () => void;
}) {
  const shares = requestShares(request.items);
  const org = request.requester.organization;
  const open = request.items.filter(
    (item) => item.status === "OPEN" && hasNeed(item.progress),
  ).length;
  const items = request.items.slice(0, SHOWN);
  const more = request.items.length - items.length;

  return (
    <LiveFlashLi
      value={`${request.status}:${shares.completed}:${shares.committed}`}
      className="grid min-w-0 grid-cols-1 rounded-sm"
    >
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup={own ? undefined : "dialog"}
        className="group grid min-w-0 grid-cols-1 gap-3.5 rounded-sm border border-border bg-card p-4 text-left transition-[border-color,box-shadow] hover:border-foreground/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none sm:p-5"
      >
        <span className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <span className="grid min-w-0 gap-1.5">
            <span className="line-clamp-2 font-heading text-xl leading-tight font-extrabold text-foreground uppercase">
              {request.title}
            </span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex min-w-0 items-center gap-1.5">
                {org && (
                  <EntityAvatar
                    url={org.logoUrl}
                    id={org.id}
                    name={org.name}
                    size={16}
                    kind="organization"
                  />
                )}
                <span className="truncate">
                  {org ? org.name : "Member request"}
                </span>
              </span>
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPinIcon className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{request.location.name}</span>
              </span>
              <span className="font-mono tabular-nums">
                {open} of {plural(request.items.length, "item")} open
              </span>
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {own && <YourRequest />}
            <StatusLabel status={REQUEST_STATUS[request.status]} />
          </span>
        </span>

        <span className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {items.map((item) => {
            const bar =
              item.status === "TARGET_MET"
                ? { completed: 100, committed: 0 }
                : progressShares(item.progress, item.targetQuantity);
            return (
              <span key={item.id} className="grid min-w-0 gap-1.5">
                <span className="flex min-w-0 items-center gap-2 text-[13px]">
                  <CategoryChip code={item.category.code} size="sm" />
                  <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                    {item.description}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                    {formatQuantity(item.progress.completedQuantity)} /{" "}
                    {formatQuantity(item.targetQuantity)}{" "}
                    {displayUnit(item.unit)}
                  </span>
                </span>
                <ProgressBar
                  done={bar.completed}
                  underway={bar.committed}
                  size="sm"
                />
              </span>
            );
          })}
        </span>

        <span className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span className="font-mono tabular-nums">
            {shares.completed}% met
            {shares.committed > 0 && ` · ${shares.committed}% on the way`}
            {more > 0 && ` · ${plural(more, "more item")}`}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-foreground">
            {own ? "Manage request" : "View request"}
            <ArrowRightIcon
              className="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </span>
        </span>
      </button>
    </LiveFlashLi>
  );
}
