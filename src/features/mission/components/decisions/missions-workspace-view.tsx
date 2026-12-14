"use client";

import { Pager } from "@/components/table/pager";
import { useAuth } from "@/features/auth/hooks/use-auth";
import type { MembershipRole, MissionStatus } from "@/lib/api";
import { useParams } from "next/navigation";
import { useState } from "react";
import { MISSION_FILTERS, PAGE_SIZE } from "../../constants";
import { useOrganizationMissions } from "../../queries/missions";
import { FilterChips } from "../filter-chips";
import { ListState, RowList } from "../list-state";
import { MissionRow } from "../missions/mission-row";
import { MissionsMap } from "../missions/missions-map";
import { VolunteerSuggestions } from "@/features/agent/components/suggestions/volunteer-suggestions";
import { roleAllows } from "@/lib/roles";

type MissionFilter = (typeof MISSION_FILTERS)[number]["value"];

// The backend lets these decide; convenience only.
const DECIDERS: readonly MembershipRole[] = ["LEAD_COORDINATOR", "COORDINATOR"];

/** Workspace → Missions: a map of ongoing missions and every mission. Any member reads; allocations are decided per event (2026-12-14). */
export function MissionsWorkspaceView() {
  const { orgId } = useParams<{ orgId: string }>();
  const { account } = useAuth();
  const role = account?.membership?.role;
  const [filter, setFilter] = useState<MissionFilter>("open");
  const [page, setPage] = useState(1);

  const missions = useOrganizationMissions(orgId, {
    status: filter === "open" ? undefined : (filter as MissionStatus),
    page,
    pageSize: PAGE_SIZE,
  });

  const ongoing = useOrganizationMissions(orgId, { pageSize: 100 });

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
            Missions
          </h1>
          <p className="mt-3 max-w-prose text-sm text-muted-foreground">
            Where your stock is going.
          </p>
        </div>
      </div>

      <MissionsMap orgId={orgId} missions={ongoing.data?.items ?? []} />

      {roleAllows(role, DECIDERS) && <VolunteerSuggestions orgId={orgId} />}

      <section aria-labelledby="missions-heading" className="grid gap-3">
        <h2
          id="missions-heading"
          className="font-heading text-2xl leading-none font-extrabold text-foreground uppercase"
        >
          All missions
        </h2>
        <FilterChips
          label="Mission status"
          options={MISSION_FILTERS}
          value={filter}
          onChange={(value) => {
            setFilter(value);
            setPage(1);
          }}
        />
        <ListState
          isLoading={missions.isLoading}
          isError={missions.isError}
          isEmpty={!missions.data?.items.length}
          what="missions"
          empty="No missions here yet. One starts when you accept an allocation."
          onRetry={() => missions.refetch()}
        >
          <RowList busy={missions.isPlaceholderData}>
            {missions.data?.items.map((mission) => (
              <MissionRow
                key={mission.id}
                mission={mission}
                showContributor={false}
                showEvent
              />
            ))}
          </RowList>
          {missions.data && (
            <Pager
              page={page}
              pageSize={PAGE_SIZE}
              total={missions.data.total}
              onPage={setPage}
            />
          )}
        </ListState>
      </section>
    </div>
  );
}
