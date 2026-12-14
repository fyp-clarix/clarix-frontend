"use client";

import { OrgLink } from "@/components/display/org-link";
import { CategoryChip, lookFor } from "@/components/display/category-chip";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { StatusLabel } from "@/features/event/components/status-label";
import { DonateButton } from "@/features/donation/components/donate-button";
import type { PublicRequest } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CheckIcon, LinkIcon, MapPinIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { REQUEST_STATUS } from "../../constants";
import { requestShares } from "../../lib/progress";
import { ItemRow } from "../item-row";

const label =
  "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

function Ring({ percent }: { percent: number }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 92 92"
      className="size-22 shrink-0"
      role="img"
      aria-label={`${percent}% met`}
    >
      <circle
        cx="46"
        cy="46"
        r={r}
        fill="none"
        stroke="var(--secondary)"
        strokeWidth="10"
      />
      <circle
        cx="46"
        cy="46"
        r={r}
        fill="none"
        stroke="var(--chart-2)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${(c * percent) / 100} ${c}`}
        transform="rotate(-90 46 46)"
        className="transition-[stroke-dasharray] duration-700 motion-reduce:transition-none"
      />
      <text
        x="46"
        y="52"
        textAnchor="middle"
        className="fill-foreground font-mono text-[18px] font-semibold"
      >
        {percent}%
      </text>
    </svg>
  );
}

/**
 * Everything public about one request: who asked, where, what for, and each item's progress with Donate on funds.
 * Two panes on wide screens; used in the event page's request window and on an appeal's page.
 */
export function RequestDetail({
  request,
  eventStatus,
  kind = "Request",
  actions,
  heading,
  itemAction,
}: {
  request: PublicRequest;
  eventStatus: string;
  kind?: string;
  actions?: ReactNode;
  heading?: ReactNode;
  /** An extra action on each item, e.g. Allocate for the event lead's lead coordinators. */
  itemAction?: (item: PublicRequest["items"][number]) => ReactNode;
}) {
  const shares = requestShares(request.items);
  const open = request.items.filter((item) => item.status === "OPEN").length;
  const codes = [...new Set(request.items.map((item) => item.category.code))];
  const org = request.requester.organization;
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error(
        "Couldn't copy the link. Copy it from the address bar instead.",
      );
    }
  }

  return (
    <div className="grid min-h-0 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 border-b border-border bg-muted p-6 lg:border-r lg:border-b-0 lg:p-8">
        <div className="flex items-center justify-between gap-2">
          <span className={cn(label, "flex min-w-0 items-center gap-2")}>
            {org ? (
              <OrgLink id={org.id} className="min-w-0">
                <EntityAvatar
                  url={org.logoUrl}
                  id={org.id}
                  name={org.name}
                  size={20}
                  kind="organization"
                />
                <span className="truncate">
                  {kind} · {org.name}
                </span>
              </OrgLink>
            ) : (
              <span className="truncate">{kind} · Member request</span>
            )}
          </span>
          <StatusLabel status={REQUEST_STATUS[request.status]} />
        </div>
        {heading ?? (
          <h2 className="font-heading text-4xl leading-[0.98] font-extrabold text-balance break-words text-foreground uppercase">
            {request.title}
          </h2>
        )}
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <MapPinIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            {request.location.name}
            {request.location.publicAddress && (
              <span className="block text-xs">
                {request.location.publicAddress}
              </span>
            )}
          </span>
        </p>
        <div
          className="flex flex-wrap gap-1.5"
          aria-label={`Needs: ${codes.map((code) => lookFor(code).label).join(", ")}`}
        >
          {codes.map((code) => (
            <CategoryChip key={code} code={code} size="sm" />
          ))}
        </div>
        <div className="flex items-center gap-4 rounded-sm border border-border bg-card p-4">
          <Ring percent={shares.completed} />
          <div className="grid gap-1 text-sm">
            <strong className="text-base">{shares.completed}% met</strong>
            <span className="text-muted-foreground">
              {open === 0
                ? "Every item is met"
                : `${open} of ${request.items.length} items still need help`}
            </span>
            {shares.committed > 0 && (
              <span className="text-muted-foreground">
                {shares.committed}% more on the way
              </span>
            )}
          </div>
        </div>
        <div className="grid gap-1.5">
          <span className={label}>What is needed</span>
          <p className="text-sm leading-relaxed whitespace-pre-line text-foreground/85">
            {request.description}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex h-10 items-center gap-2 rounded-sm border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {copied ? (
              <CheckIcon className="size-4" aria-hidden="true" />
            ) : (
              <LinkIcon className="size-4" aria-hidden="true" />
            )}
            {copied ? "Link copied" : "Copy link"}
          </button>
          {actions}
        </div>
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 p-6 lg:p-8">
        <span className={label}>Items · {request.items.length}</span>
        <div className="grid gap-3">
          {request.items.map((item) => (
            <div
              key={item.id}
              className="rounded-sm border border-border bg-card p-4"
            >
              <ul>
                <ItemRow
                  item={item}
                  action={
                    <span className="flex flex-wrap items-center justify-end gap-2">
                      {itemAction?.(item)}
                      <DonateButton
                        request={request}
                        item={item}
                        eventStatus={eventStatus}
                      />
                    </span>
                  }
                />
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
