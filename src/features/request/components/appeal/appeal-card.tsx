import { EntityAvatar } from "@/components/display/entity-avatar";
import type { PublicAppeal } from "@/lib/api";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import { MapPinIcon } from "lucide-react";
import Link from "next/link";
import { appealShare, ageLabel } from "./appeal-numbers";

/** One appeal in a grid: who, how long it's been open, title, place and how much is raised of the target. */
export function AppealCard({
  appeal,
  now,
  compact = false,
}: {
  appeal: PublicAppeal;
  now: number;
  compact?: boolean;
}) {
  const percent = appealShare(appeal);
  const org = appeal.requester.organization;
  return (
    <Link
      href={`/appeals/${appeal.id}`}
      className="group grid h-full min-w-0 grid-cols-1 content-start gap-2.5 rounded-sm border border-border bg-card p-4 no-underline transition-[border-color,transform,box-shadow] hover:-translate-y-0.5 hover:border-foreground/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <span className="flex items-center justify-between gap-2 font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
        <span className="flex min-w-0 items-center gap-1.5">
          {org && (
            <EntityAvatar
              url={org.logoUrl}
              id={org.id}
              name={org.name}
              size={18}
              kind="organization"
            />
          )}
          <span className="truncate">{org ? org.name : "A member"}</span>
        </span>
        <span className="shrink-0">
          {appeal.status === "TARGET_MET"
            ? "Funded"
            : ageLabel(appeal.createdAt, now)}
        </span>
      </span>
      <span
        className={cn(
          "font-semibold leading-snug text-foreground",
          compact ? "line-clamp-1 text-sm" : "line-clamp-2 text-[17px]",
        )}
      >
        {appeal.title}
      </span>
      {!compact && (
        <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-muted-foreground">
          <MapPinIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {appeal.location.area
              ? `${appeal.location.name}, ${appeal.location.area}`
              : appeal.location.name}
          </span>
        </span>
      )}
      <span
        className="mt-1 h-2 overflow-hidden rounded-full bg-secondary"
        aria-hidden="true"
      >
        <span
          className="block h-full rounded-full bg-primary transition-[width] duration-700 motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </span>
      <span className="flex justify-between gap-2 font-mono text-xs tabular-nums">
        <span>
          {formatAmount(appeal.funding.raised)} /{" "}
          {formatAmount(appeal.funding.target)} {TOKEN_SYMBOL}
        </span>
        <span className="text-muted-foreground">{percent}%</span>
      </span>
    </Link>
  );
}
