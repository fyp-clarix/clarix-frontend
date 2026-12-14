"use client";

import { ProgressBar } from "@/components/display/progress-bar";
import { CategoryChip, lookFor } from "@/components/display/category-chip";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { LiveFlashLi } from "@/components/display/live-flash-li";
import { StatusLabel } from "@/features/event/components/status-label";
import type { PublicRequest } from "@/lib/api";
import { MapPinIcon } from "lucide-react";
import { REQUEST_STATUS } from "../../constants";
import { requestShares } from "../../lib/progress";

/** A compact request in a grid: who asked, status, title, place, categories and one overall bar. Opens the request window. */
export function RequestCard({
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
  const codes = [...new Set(request.items.map((item) => item.category.code))];
  const org = request.requester.organization;

  return (
    <LiveFlashLi
      value={`${request.status}:${shares.completed}:${shares.committed}`}
      className="grid min-w-0 grid-cols-1 rounded-sm"
    >
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup={own ? undefined : "dialog"}
        className="group grid h-full min-w-0 grid-cols-1 content-start gap-3 rounded-sm border border-border bg-card p-4 text-left transition-[border-color,transform,box-shadow] hover:-translate-y-0.5 hover:border-foreground/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      >
        <span className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            {org && (
              <EntityAvatar
                url={org.logoUrl}
                id={org.id}
                name={org.name}
                size={20}
                kind="organization"
              />
            )}
            <span className="truncate">
              {org ? org.name : "Member request"}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {own && <YourRequest />}
            <StatusLabel status={REQUEST_STATUS[request.status]} />
          </span>
        </span>
        <span className="grid gap-1">
          <span className="line-clamp-2 font-heading text-xl leading-tight font-extrabold text-foreground uppercase">
            {request.title}
          </span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <MapPinIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{request.location.name}</span>
          </span>
        </span>
        <span
          className="flex flex-wrap gap-1.5"
          aria-label={`Needs: ${codes.map((code) => lookFor(code).label).join(", ")}`}
        >
          {codes.map((code) => (
            <CategoryChip key={code} code={code} size="sm" />
          ))}
        </span>
        <span className="grid gap-1.5">
          <ProgressBar
            done={shares.completed}
            underway={shares.committed}
            size="md"
          />
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {shares.completed}% met
            {shares.committed > 0 && ` · ${shares.committed}% on the way`}
          </span>
        </span>
      </button>
    </LiveFlashLi>
  );
}

/** Marks a request the viewer (or their organization) made. */
export function YourRequest() {
  return (
    <span className="inline-flex w-fit items-center rounded-full bg-foreground px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.1em] text-background uppercase">
      Your request
    </span>
  );
}
