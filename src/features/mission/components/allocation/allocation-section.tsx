"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { EventAssignmentStatus, MissionStatus } from "@/lib/api";
import { useState } from "react";
import { ASSIGNMENT_STATUS, ASSIGNMENT_TABS, MISSION_FILTERS } from "../../constants";
import { isAllocatable } from "../../lib/allocation";
import { useEventAssignments, useEventMissions, useEventNeeds, useEventStock } from "../../queries/allocation";
import { FilterChips } from "../filter-chips";
import { ListState, RowList } from "../list-state";
import { MissionRow } from "../missions/mission-row";
import { OpenItems } from "./open-items";
import { ProposalsList } from "./proposals-list";

type Tab = "open" | "proposals" | "missions";
type MissionFilter = (typeof MISSION_FILTERS)[number]["value"];

// One page of 100 covers a simulation event's proposals and missions.
const ALL = { pageSize: 100 } as const;

/**
 * Workspace → Events → one event, for the lead organization: match declared stock to what requests still need.
 * Allocating and withdrawing are for its lead coordinators (`canAllocate`); every member can read.
 */
export function AllocationSection({ orgId, eventId, canAllocate }: { orgId: string; eventId: string; canAllocate: boolean }) {
  const [tab, setTab] = useState<Tab>("open");
  const [proposalStatus, setProposalStatus] = useState<EventAssignmentStatus>("PROPOSED");
  const [missionFilter, setMissionFilter] = useState<MissionFilter>("open");

  const needs = useEventNeeds(eventId);
  const stock = useEventStock(eventId);
  const waiting = useEventAssignments(orgId, eventId, { status: "PROPOSED", ...ALL });
  const proposals = useEventAssignments(orgId, eventId, { status: proposalStatus, ...ALL });
  const missions = useEventMissions(orgId, eventId, { status: missionFilter === "open" ? undefined : (missionFilter as MissionStatus), ...ALL });

  const openCount = needs.data?.requests.flatMap((r) => r.items).filter(isAllocatable).length;

  return (
    <section aria-labelledby="allocation-heading" className="grid gap-4">
      <div>
        <h2 id="allocation-heading" className="font-heading text-2xl leading-none font-extrabold text-foreground uppercase">
          Allocation
        </h2>
        <p className="mt-1.5 max-w-prose text-sm text-muted-foreground">Match declared stock to what requests still need. The stock&apos;s owner accepts before it becomes a mission.</p>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList variant="line">
          <TabsTrigger value="open">Open items{openCount !== undefined && <span className="ml-1.5 font-mono text-xs text-muted-foreground">{openCount}</span>}</TabsTrigger>
          <TabsTrigger value="proposals">
            Proposals{waiting.data && <span className="ml-1.5 font-mono text-xs text-muted-foreground">{waiting.data.total}</span>}
          </TabsTrigger>
          <TabsTrigger value="missions">Missions</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "open" && (
        <ListState
          isLoading={needs.isLoading || stock.isLoading}
          isError={needs.isError || stock.isError}
          isEmpty={false}
          what="this event's needs"
          empty={null}
          onRetry={() => Promise.all([needs.refetch(), stock.refetch()])}
        >
          {needs.data && stock.data && (
            <OpenItems orgId={orgId} eventId={eventId} needs={needs.data} event={stock.data} proposals={waiting.data?.items ?? []} canAllocate={canAllocate} />
          )}
        </ListState>
      )}

      {tab === "proposals" && (
        <div className="grid gap-3">
          <FilterChips
            label="Proposal status"
            options={ASSIGNMENT_TABS.map((value) => ({ value, label: ASSIGNMENT_STATUS[value].label }))}
            value={proposalStatus}
            onChange={setProposalStatus}
          />
          <ListState
            isLoading={proposals.isLoading}
            isError={proposals.isError}
            isEmpty={!proposals.data?.items.length}
            what="proposals"
            empty={`No ${ASSIGNMENT_STATUS[proposalStatus].label.toLowerCase()} proposals.`}
            onRetry={() => proposals.refetch()}
          >
            <ProposalsList orgId={orgId} eventId={eventId} proposals={proposals.data?.items ?? []} busy={proposals.isPlaceholderData} canWithdraw={canAllocate} />
          </ListState>
        </div>
      )}

      {tab === "missions" && (
        <div className="grid gap-3">
          <FilterChips label="Mission status" options={MISSION_FILTERS} value={missionFilter} onChange={setMissionFilter} />
          <ListState
            isLoading={missions.isLoading}
            isError={missions.isError}
            isEmpty={!missions.data?.items.length}
            what="missions"
            empty="No missions here yet. A mission starts when a stock owner accepts an allocation."
            onRetry={() => missions.refetch()}
          >
            <RowList busy={missions.isPlaceholderData}>
              {missions.data?.items.map((mission) => (
                <MissionRow key={mission.id} mission={mission} />
              ))}
            </RowList>
          </ListState>
        </div>
      )}
    </section>
  );
}
