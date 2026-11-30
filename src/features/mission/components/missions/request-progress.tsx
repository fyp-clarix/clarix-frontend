"use client";

import type { Mission } from "@/lib/api";
import { formatQuantity, toMilli } from "@/lib/quantity";
import { usePublicEventForMission } from "../../queries/missions";

const share = (part: string, whole: string) => {
  const w = toMilli(whole);
  return w === BigInt(0) ? 0 : Math.min(100, Number((toMilli(part) * BigInt(10000)) / w) / 100);
};

/**
 * The request item this mission serves, as one bar: what is done, what is on its way, and this mission's own portion
 * pulsing inside it. The status label above already says where the mission stands.
 */
export function RequestProgress({ mission }: { mission: Mission }) {
  const event = usePublicEventForMission(mission.eventId);
  const item = event.data?.requests.flatMap((r) => r.items).find((i) => i.id === mission.item.id);
  if (!item) return <div className="h-16 animate-pulse rounded-sm bg-muted" aria-hidden="true" />;

  const done = share(item.progress.completedQuantity, item.targetQuantity);
  const onWay = Math.min(100 - done, share(item.progress.committedQuantity, item.targetQuantity));
  const mine = share(mission.commitment.acceptedQuantity, item.targetQuantity);
  const completed = mission.status === "COMPLETED";
  // A completed mission sits at the end of the done part; an open one at the start of the on-the-way part.
  const left = completed ? Math.max(0, done - mine) : done;
  const unit = item.unit;

  return (
    <section aria-label="Request progress" className="grid gap-2.5 rounded-sm border border-border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Request item progress</span>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {formatQuantity(item.progress.completedQuantity)} done · {formatQuantity(item.progress.committedQuantity)} on the way · of {formatQuantity(item.targetQuantity)} {unit}
        </span>
      </div>
      <div className="relative h-4 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`This mission carries ${formatQuantity(mission.commitment.acceptedQuantity)} ${unit} of ${formatQuantity(item.targetQuantity)}`}>
        <span className="absolute inset-y-0 left-0 bg-chart-2" style={{ width: `${done}%` }} />
        <span className="absolute inset-y-0 bg-chart-2/40" style={{ left: `${done}%`, width: `${onWay}%` }} />
        {mission.status !== "CANCELLED" && (
          <span
            className="absolute inset-y-0 rounded-full bg-primary/50 animate-[portion-breathe_2.2s_ease-in-out_infinite]"
            style={{ left: `${left}%`, width: `${Math.max(mine, 1.5)}%` }}
          />
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-chart-2" aria-hidden="true" />Done</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-chart-2/40" aria-hidden="true" />On the way</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary/50" aria-hidden="true" />This mission · {formatQuantity(mission.commitment.acceptedQuantity)} {unit}</span>
      </div>
    </section>
  );
}
