"use client";

import { CategoryChip, lookFor } from "@/components/display/category-chip";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { LiveFlashLi } from "@/components/display/live-flash-li";
import { StatusLabel } from "@/features/event/components/status-label";
import type { PublicRequest } from "@/lib/api";
import { MapPinIcon } from "lucide-react";
import { REQUEST_STATUS } from "../../constants";
import { requestShares } from "../../lib/progress";

/** A compact request in a grid: who asked, status, title, place, categories and one overall bar. Opens the request window. */
export function RequestCard({ request, onOpen }: { request: PublicRequest; onOpen: () => void }) {
  const shares = requestShares(request.items);
  const codes = [...new Set(request.items.map((item) => item.category.code))];
  const org = request.requester.organization;

  return (
    <LiveFlashLi value={`${request.status}:${shares.completed}:${shares.committed}`} className="grid min-w-0 grid-cols-1 rounded-sm">
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        className="group grid h-full min-w-0 grid-cols-1 content-start gap-3 rounded-sm border border-border bg-card p-4 text-left transition-[border-color,transform,box-shadow] hover:-translate-y-0.5 hover:border-foreground/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      >
        <span className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            {org && <EntityAvatar url={org.logoUrl} id={org.id} name={org.name} size={20} kind="organization" />}
            <span className="truncate">{org ? org.name : "Member request"}</span>
          </span>
          <StatusLabel status={REQUEST_STATUS[request.status]} />
        </span>
        <span className="grid gap-1">
          <span className="line-clamp-2 font-heading text-xl leading-tight font-extrabold text-foreground uppercase">{request.title}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <MapPinIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{request.location.name}</span>
          </span>
        </span>
        <span className="flex flex-wrap gap-1.5" aria-label={`Needs: ${codes.map((code) => lookFor(code).label).join(", ")}`}>
          {codes.map((code) => (
            <CategoryChip key={code} code={code} size="sm" />
          ))}
        </span>
        <span className="grid gap-1.5">
          <span className="flex h-2 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
            <span className="h-full bg-chart-2 transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${shares.completed}%` }} />
            <span className="h-full bg-chart-2/40 transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${shares.committed}%` }} />
          </span>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {shares.completed}% met{shares.committed > 0 && ` · ${shares.committed}% on the way`}
          </span>
        </span>
      </button>
    </LiveFlashLi>
  );
}
