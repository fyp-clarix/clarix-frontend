import { EntityAvatar } from "@/components/display/entity-avatar";
import { StatusLabel } from "@/features/event/components/status-label";
import type { MissionVolunteer } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { VOLUNTEER_STATUS } from "../../constants";

/** The mission's volunteers and where each stands. */
export function VolunteersList({
  volunteers,
}: {
  volunteers: MissionVolunteer[];
}) {
  if (!volunteers.length) {
    return (
      <p className="rounded-sm border border-dashed border-border px-5 py-6 text-center text-sm text-muted-foreground">
        No one has been offered this mission yet.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-sm border border-border bg-card">
      {volunteers.map((v) => (
        <li key={v.id} className="flex items-center gap-3 px-4 py-2.5">
          <EntityAvatar
            url={v.avatarUrl}
            id={v.membershipId}
            name={v.displayName}
            size={30}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-foreground">
              {v.displayName}
            </span>
            <span className="block font-mono text-xs text-muted-foreground tabular-nums">
              {v.acceptedAt
                ? `Accepted ${dateFormat.format(new Date(v.acceptedAt))}`
                : `Offered ${dateFormat.format(new Date(v.offeredAt))}`}
            </span>
          </span>
          <StatusLabel status={VOLUNTEER_STATUS[v.status]} />
        </li>
      ))}
    </ul>
  );
}
