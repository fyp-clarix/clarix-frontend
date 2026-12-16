"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import type { AgentAction, AgentActionOutcome } from "@/lib/api";
import { dateTimeFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  ArrowUpRightIcon,
  ChevronDownIcon,
  CircleCheckIcon,
  CircleHelpIcon,
  CircleSlashIcon,
  CircleXIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { ACTION_APPROVAL, ACTION_OUTCOME } from "../../constants";
import { recordLink } from "../../lib/action-history";

/** Details shown before the toggle; a card with more keeps the rest folded. */
const SHOWN = 3;

const OUTCOME: Record<AgentActionOutcome, { icon: LucideIcon; tone: string }> =
  {
    DONE: { icon: CircleCheckIcon, tone: "text-primary" },
    FAILED: { icon: CircleXIcon, tone: "text-destructive" },
    NOT_RUN: { icon: CircleSlashIcon, tone: "text-muted-foreground" },
    UNKNOWN: { icon: CircleHelpIcon, tone: "text-muted-foreground" },
  };

/**
 * One change Sirius carried out after an approval: what was approved (the card as the approver saw it), how it
 * went, who approved it and when, and the record it made when there is one.
 */
export function ActionRow({ action }: { action: AgentAction }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const { icon: Icon, tone } = OUTCOME[action.outcome];
  const link = action.record ? recordLink(action.record) : null;
  const folded = action.fields.length - SHOWN;
  const fields = open ? action.fields : action.fields.slice(0, SHOWN);

  return (
    <article className="flex gap-3 px-4 py-3.5 sm:px-5">
      <Icon
        className={cn("mt-0.5 size-4.5 shrink-0", tone)}
        aria-hidden="true"
      />
      <div className="grid min-w-0 flex-1 gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h4 className="min-w-0 text-sm leading-snug font-medium text-foreground">
            {action.title}
          </h4>
          <span
            className={cn(
              "font-mono text-[10.5px] tracking-[0.14em] uppercase",
              tone,
            )}
          >
            {ACTION_OUTCOME[action.outcome]}
          </span>
        </div>

        {fields.length > 0 && (
          <dl
            id={detailsId}
            className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-[13px]"
          >
            {fields.map((field, n) => (
              <div key={n} className="col-span-2 grid grid-cols-subgrid">
                <dt className="text-muted-foreground">{field.label}</dt>
                <dd className="min-w-0 break-words text-foreground">
                  {field.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {folded > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen(!open)}
            className="inline-flex w-fit items-center gap-1 rounded-sm text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ChevronDownIcon
              className={cn(
                "size-3.5 transition-transform motion-reduce:transition-none",
                open && "rotate-180",
              )}
              aria-hidden="true"
            />
            {open
              ? "Fewer details"
              : `${folded} more ${folded === 1 ? "detail" : "details"}`}
          </button>
        )}

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
          <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-muted-foreground">
            <EntityAvatar
              url={action.approvedBy.avatarUrl}
              id={action.approvedBy.id}
              name={action.approvedBy.displayName}
              size={18}
            />
            <span>
              Approved by{" "}
              <span className="font-medium text-foreground">
                {action.approvedBy.displayName}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span>{ACTION_APPROVAL[action.source]}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={action.approvedAt} className="tabular-nums">
              {dateTimeFormat.format(new Date(action.approvedAt))}
            </time>
          </p>
          {link && (
            <Link
              href={link.href}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-primary underline-offset-2 hover:underline"
            >
              {link.label}
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
