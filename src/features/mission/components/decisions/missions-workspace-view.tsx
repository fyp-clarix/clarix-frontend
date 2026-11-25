"use client";

import { Pager } from "@/components/table/pager";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { ProposalsToDecide } from "./proposals-to-decide";

type Tab = "decide" | "missions";
type MissionFilter = (typeof MISSION_FILTERS)[number]["value"];

// The backend lets these decide; convenience only.
const DECIDERS: readonly MembershipRole[] = ["LEAD_COORDINATOR", "COORDINATOR"];

/** Workspace → Missions: allocations of the organization's stock to decide, and the missions they became. Any member reads. */
export function MissionsWorkspaceView() {
  const { orgId } = useParams<{ orgId: string }>();
  const { account } = useAuth();
  const role = account?.membership?.role;
  const [tab, setTab] = useState<Tab>("decide");
  const [filter, setFilter] = useState<MissionFilter>("open");
  const [page, setPage] = useState(1);

  const proposals = useOwnerAssignments(orgId, { status: "PROPOSED", pageSize: 100 });
  const missions = useOrganizationMissions(orgId, { status: filter === "open" ? undefined : (filter as MissionStatus), page, pageSize: PAGE_SIZE });

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">Missions</h1>
        <p className="mt-3 max-w-prose text-sm text-muted-foreground">Allocations of your stock that wait for your decision, and the missions they became.</p>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList variant="line">
          <TabsTrigger value="decide">
            To decide{proposals.data && <span className="ml-1.5 font-mono text-xs text-muted-foreground">{proposals.data.total}</span>}
          </TabsTrigger>
          <TabsTrigger value="missions">Missions</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "decide" ? (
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
      ) : (
        <div className="grid gap-3">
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
        </div>
      )}
    </div>
  );
}
