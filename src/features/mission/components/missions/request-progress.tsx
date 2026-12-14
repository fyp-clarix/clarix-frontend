"use client";

import type { ItemPortion, Mission } from "@/lib/api";
import { formatQuantity, toMilli } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import {
  useItemPortions,
  usePublicEventForMission,
} from "../../queries/missions";

const share = (part: string, whole: string) => {
  const w = toMilli(whole);
  return w === BigInt(0)
    ? 0
    : Math.min(100, Number((toMilli(part) * BigInt(10000)) / w) / 100);
};

// Each portion's look: done or on the way, and brass for this mission's own.
const SEGMENT = {
  other: {
    DONE: "bg-(--progress-from)",
    ON_THE_WAY: "bg-[color-mix(in_srgb,var(--progress-to)_55%,transparent)]",
  },
  mine: { DONE: "bg-primary", ON_THE_WAY: "bg-primary/45" },
} as const;

/**
 * The request item this mission serves, split into its portions: one segment per organization's commitment, done
 * ones first, then those on the way, with small gaps between them. This mission's segment is brass, so its share of
 * the item reads at a glance. The status label above already says where the mission stands.
 */
export function RequestProgress({ mission }: { mission: Mission }) {
  const event = usePublicEventForMission(mission.eventId);
  const portions = useItemPortions(mission.id);
  const item = event.data?.requests
    .flatMap((r) => r.items)
    .find((i) => i.id === mission.item.id);
  if (!item || !portions.data)
    return (
      <div
        className="h-16 animate-pulse rounded-sm bg-muted"
        aria-hidden="true"
      />
    );

  const unit = item.unit;
  const target = portions.data.target;
  const parts = portions.data.items;
  const label = (p: ItemPortion) =>
    `${p.mine ? "This mission" : p.organization.name}: ${formatQuantity(p.quantity)} ${unit}, ${p.state === "DONE" ? "done" : "on the way"}`;

  return (
    <section
      aria-label="Request progress"
      className="grid gap-2.5 rounded-sm border border-border bg-card p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          Request item progress
        </span>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {formatQuantity(item.progress.completedQuantity)} done ·{" "}
          {formatQuantity(item.progress.committedQuantity)} on the way · of{" "}
          {formatQuantity(item.targetQuantity)} {unit}
        </span>
      </div>
      <div
        className="flex h-4 gap-0.5 overflow-hidden rounded-full bg-(--progress-track)"
        role="img"
        aria-label={`${parts.length} portions of ${formatQuantity(target)} ${unit}. ${parts.map(label).join(". ")}`}
      >
        {parts.map((p) => (
          <span
            key={p.commitmentId}
            title={label(p)}
            className={cn(
              "h-full shrink-0 first:rounded-l-full",
              SEGMENT[p.mine ? "mine" : "other"][p.state],
            )}
            style={{ width: `${Math.max(share(p.quantity, target), 0.8)}%` }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full bg-(--progress-from)"
            aria-hidden="true"
          />
          Done
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full bg-[color-mix(in_srgb,var(--progress-to)_55%,transparent)]"
            aria-hidden="true"
          />
          On the way
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full bg-primary"
            aria-hidden="true"
          />
          This mission · {formatQuantity(mission.commitment.acceptedQuantity)}{" "}
          {unit}
        </span>
      </div>
    </section>
  );
}
