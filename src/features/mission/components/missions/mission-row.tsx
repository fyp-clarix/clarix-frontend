import { CategoryChip } from "@/components/display/category-chip";
import { LiveFlashLi } from "@/components/display/live-flash-li";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { StatusLabel } from "@/features/event/components/status-label";
import type { Mission } from "@/lib/api";
import { ArrowRightIcon, MapPinIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { MISSION_STATUS } from "../../constants";
import { portion } from "../../lib/units";
import { volunteerCount } from "../../lib/volunteers";
import { OwnerLabel } from "../owner-label";

/** One mission in a list: what, whose, where, volunteers and state, linking to its page. */
export function MissionRow({
  mission,
  showContributor = true,
  showEvent = false,
  ownOrgId,
}: {
  mission: Mission;
  showContributor?: boolean;
  showEvent?: boolean;
  /** With it, the contributor shows as a labelled owner, and your own organization's as "Allocated to your org". */
  ownOrgId?: string;
}) {
  return (
    <LiveFlashLi value={`${mission.status}:${mission.volunteers?.length ?? 0}`}>
      <Link
        href={`/missions/${mission.id}`}
        className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <CategoryChip code={mission.item.category.code} />
        <span className="grid min-w-0 gap-0.5">
          <span className="truncate text-sm font-semibold text-foreground">
            {mission.item.description}
          </span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            {showEvent && (
              <span className="truncate">{mission.event.title}</span>
            )}
            {showContributor &&
              (ownOrgId ? (
                <OwnerLabel owner={mission.contributor} ownOrgId={ownOrgId} />
              ) : (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <EntityAvatar
                    url={mission.contributor.logoUrl}
                    id={mission.contributor.id}
                    name={mission.contributor.name}
                    size={16}
                    kind="organization"
                  />
                  <span className="truncate">{mission.contributor.name}</span>
                </span>
              ))}
            <span className="inline-flex items-center gap-1">
              <MapPinIcon className="size-3.5" aria-hidden="true" />
              {mission.request.location.name}
            </span>
            <span className="inline-flex items-center gap-1">
              <UsersIcon className="size-3.5" aria-hidden="true" />
              {volunteerCount(mission)}
            </span>
          </span>
        </span>
        <span className="flex items-center gap-4 max-sm:col-span-full max-sm:col-start-2">
          <span className="font-mono text-sm whitespace-nowrap tabular-nums">
            {portion(mission.commitment.acceptedQuantity, mission.item.unit)}
          </span>
          <StatusLabel status={MISSION_STATUS[mission.status]} />
          <ArrowRightIcon
            className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </Link>
    </LiveFlashLi>
  );
}
