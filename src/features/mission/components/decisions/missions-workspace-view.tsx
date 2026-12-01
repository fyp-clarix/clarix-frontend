"use client";

import { Pager } from "@/components/table/pager";
import { CountLink, ListModal } from "@/components/display/list-modal";
import { useAuth } from "@/features/auth/hooks/use-auth";
import type { MembershipRole, MissionStatus } from "@/lib/api";
import { useParams } from "next/navigation";
import { useState } from "react";
import { MISSION_FILTERS, PAGE_SIZE } from "../../constants";
import { useOwnerAssignments } from "../../queries/allocation";
import { useOrganizationMissions } from "../../queries/missions";
import { FilterChips } from "../filter-chips";
import { ListState, RowList } from "../list-state";
import { MissionRow } from "../missions/mission-row";
import { MissionsMap } from "../missions/missions-map";
import { ProposalsToDecide } from "./proposals-to-decide";
import { VolunteerSuggestions } from "@/features/agent/components/suggestions/volunteer-suggestions";

type MissionFilter = (typeof MISSION_FILTERS)[number]["value"];

// The backend lets these decide; convenience only.
const DECIDERS: readonly MembershipRole[] = ["LEAD_COORDINATOR", "COORDINATOR"];

/** Workspace → Missions: a map of ongoing missions, allocations to decide in a window, and every mission. Any member reads. */
export function MissionsWorkspaceView() {
  const { orgId } = useParams<{ orgId: string }>();
  const { account } = useAuth();
  const role = account?.membership?.role;
  const [deciding, setDeciding] = useState(false);
  const [filter, setFilter] = useState<MissionFilter>("open");
  const [page, setPage] = useState(1);

  const proposals = useOwnerAssignments(orgId, { status: "PROPOSED", pageSize: 100 });
  const missions = useOrganizationMissions(orgId, { status: filter === "open" ? undefined : (filter as MissionStatus), page, pageSize: PAGE_SIZE });

  const ongoing = useOrganizationMissions(orgId, { pageSize: 100 });

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">Missions</h1>
          <p className="mt-3 max-w-prose text-sm text-muted-foreground">Where your stock is going, and the allocations that wait for your decision.</p>
        </div>
        <CountLink count={proposals.data?.total ?? 0} loading={proposals.isLoading} label="to decide" empty="Nothing to decide" onOpen={() => setDeciding(true)} />
      </div>

      <MissionsMap orgId={orgId} missions={ongoing.data?.items ?? []} />

      {role !== undefined && DECIDERS.includes(role) && <VolunteerSuggestions orgId={orgId} />}

      <ListModal open={deciding} onClose={() => setDeciding(false)} title="To decide" description="Allocations of your stock from an event's lead. Accept to start a mission.">
        <ListState
          isLoading={proposals.isLoading}
          isError={proposals.isError}
          isEmpty={!proposals.data?.items.length}
          what="allocations"
          empty="Nothing to decide. When an event's lead allocates your stock, it waits here."
          onRetry={() => proposals.refetch()}
        >
          <ProposalsToDecide orgId={orgId} proposals={proposals.data?.items ?? []} busy={proposals.isPlaceholderData} canDecide={role !== undefined && DECIDERS.includes(role)} />
        </ListState>
      </ListModal>

      <section aria-labelledby="missions-heading" className="grid gap-3">
        <h2 id="missions-heading" className="font-heading text-2xl leading-none font-extrabold text-foreground uppercase">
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
              <MissionRow key={mission.id} mission={mission} showContributor={false} showEvent />
            ))}
          </RowList>
          {missions.data && <Pager page={page} pageSize={PAGE_SIZE} total={missions.data.total} onPage={setPage} />}
        </ListState>
      </section>
    </div>
  );
}
