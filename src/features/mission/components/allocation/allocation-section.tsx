"use client";

import { Pager } from "@/components/table/pager";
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

// One page of 100 covers a simulation event's proposals and missions; they are shown 5 at a time.
const ALL = { pageSize: 100 } as const;
const PAGE = 5;

/** Your own organization's allocations first, then the rest in their order. */
const ownFirst = <T,>(rows: T[], isOwn: (row: T) => boolean) => [...rows.filter(isOwn), ...rows.filter((r) => !isOwn(r))];
// A page past the end (rows went away) shows the last one instead of nothing.
const clamp = (rows: unknown[], page: number) => Math.min(page, Math.max(1, Math.ceil(rows.length / PAGE)));
const pageOf = <T,>(rows: T[], page: number) => {
  const p = clamp(rows, page);
  return rows.slice((p - 1) * PAGE, p * PAGE);
};

/**
 * Workspace → Events → one event, for the lead organization: match declared stock to what requests still need.
 * Allocating and withdrawing are for its lead coordinators (`canAllocate`); every member can read.
 */
export function AllocationSection({ orgId, eventId, canAllocate, canDecide = false }: { orgId: string; eventId: string; canAllocate: boolean; canDecide?: boolean }) {
  const [tab, setTab] = useState<Tab>("open");
  const [proposalStatus, setProposalStatus] = useState<EventAssignmentStatus>("PROPOSED");
  const [missionFilter, setMissionFilter] = useState<MissionFilter>("open");
  const [proposalPage, setProposalPage] = useState(1);
  const [missionPage, setMissionPage] = useState(1);

  const needs = useEventNeeds(eventId);
  const stock = useEventStock(eventId);
  const waiting = useEventAssignments(orgId, eventId, { status: "PROPOSED", ...ALL });
  const proposals = useEventAssignments(orgId, eventId, { status: proposalStatus, ...ALL });
  const missions = useEventMissions(orgId, eventId, { status: missionFilter === "open" ? undefined : (missionFilter as MissionStatus), ...ALL });

  const openCount = needs.data?.requests.flatMap((r) => r.items).filter(isAllocatable).length;
  const proposalRows = ownFirst(proposals.data?.items ?? [], (p) => p.stock.owner.id === orgId);
  const missionRows = ownFirst(missions.data?.items ?? [], (m) => m.contributor.id === orgId);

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
            onChange={(status) => {
              setProposalStatus(status);
              setProposalPage(1);
            }}
          />
          <ListState
            isLoading={proposals.isLoading}
            isError={proposals.isError}
            isEmpty={!proposals.data?.items.length}
            what="proposals"
            empty={`No ${ASSIGNMENT_STATUS[proposalStatus].label.toLowerCase()} proposals.`}
            onRetry={() => proposals.refetch()}
          >
            <ProposalsList orgId={orgId} eventId={eventId} proposals={pageOf(proposalRows, proposalPage)} busy={proposals.isPlaceholderData} canWithdraw={canAllocate} canDecide={canDecide} />
            <Pager page={clamp(proposalRows, proposalPage)} pageSize={PAGE} total={proposalRows.length} onPage={setProposalPage} />
          </ListState>
        </div>
      )}

      {tab === "missions" && (
        <div className="grid gap-3">
          <FilterChips
            label="Mission status"
            options={MISSION_FILTERS}
            value={missionFilter}
            onChange={(filter) => {
              setMissionFilter(filter);
              setMissionPage(1);
            }}
          />
          <ListState
            isLoading={missions.isLoading}
            isError={missions.isError}
            isEmpty={!missions.data?.items.length}
            what="missions"
            empty="No missions here yet. A mission starts when a stock owner accepts an allocation."
            onRetry={() => missions.refetch()}
          >
            <RowList busy={missions.isPlaceholderData}>
              {pageOf(missionRows, missionPage).map((mission) => (
                <MissionRow key={mission.id} mission={mission} ownOrgId={orgId} />
              ))}
            </RowList>
            <Pager page={clamp(missionRows, missionPage)} pageSize={PAGE} total={missionRows.length} onPage={setMissionPage} />
          </ListState>
        </div>
      )}
    </section>
  );
}
