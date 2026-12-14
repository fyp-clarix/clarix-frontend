"use client";

import { usePageContext } from "@/hooks/use-page-context";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AllocationSection } from "@/features/mission/components/allocation/allocation-section";
import { EventMissionsMap } from "@/features/mission/components/missions/event-missions-map";
import { EventRequestsTab } from "@/features/request/components/workspace/event-requests-tab";
import type { EventDetail } from "@/lib/api";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  isWorkdeskTab,
  useWorkdeskTab,
  type WorkdeskTab,
} from "../../hooks/use-workdesk-tab";

// The working surface: a tinted tray, so it reads apart from the event details below it.
const PANEL = "min-w-0 rounded-md border border-border bg-muted/40 p-4 sm:p-5";

type Tab = WorkdeskTab;

type EventDeskTabsProps = {
  orgId: string;
  eventId: string;
  detail: EventDetail;
  /** The lead sees every mission; the others their own. Everyone sees the allocations. */
  isLead: boolean;
  canAllocate: boolean;
  /** A participant's coordinators commit their own stock (2026-12-14). */
  canCommitOwn: boolean;
  /** Accepting or rejecting allocations of the organization's own stock: its lead coordinators and coordinators. */
  canDecide: boolean;
  showSuggestions: boolean;
};

/**
 * The workspace event's desk, one step of the work per tab, in the order it happens: Requests (what's needed, the most
 * urgent first), Allocation (the lead decides who sends what), Missions (what's on the way).
 */
export function EventDeskTabs({
  orgId,
  eventId,
  detail,
  isLead,
  canAllocate,
  canCommitOwn,
  canDecide,
  showSuggestions,
}: EventDeskTabsProps) {
  // A notification links straight to a tab, and to a proposal in it: ?tab=allocation&proposal=…
  const search = useSearchParams();
  const linked = search.get("tab");
  // The tab last open on this event, remembered across pages; a link's tab wins until the user picks another.
  const [remembered, remember] = useWorkdeskTab(eventId);
  const [override, setOverride] = useState<Tab | null>(
    isWorkdeskTab(linked) ? linked : null,
  );
  // A second notification opened while already on the page changes only the query string.
  const [seen, setSeen] = useState(linked);
  if (linked !== seen) {
    setSeen(linked);
    if (isWorkdeskTab(linked)) setOverride(linked);
  }
  // A linked tab becomes the remembered one, so coming back without the link shows it too.
  useEffect(() => {
    if (override) remember(override);
  }, [override, remember]);
  const tab = override ?? remembered;
  const setTab = (next: Tab) => {
    setOverride(null);
    remember(next);
  };
  usePageContext({
    view: `Workdesk › ${tab[0].toUpperCase()}${tab.slice(1)}`,
    level: 1,
  });
  const tabs: { value: Tab; label: string }[] = [
    { value: "requests", label: "Requests" },
    // Every member sees the allocations (2026-12-14); only the lead's coordinators change them.
    { value: "allocation", label: "Allocation" },
    { value: "missions", label: "Missions" },
  ];

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => setTab(value as Tab)}
      aria-labelledby="workdesk-heading"
      className="grid gap-4"
    >
      {/* The title and the steps share one line, like every section head on the page; the steps read left to right. */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h2
          id="workdesk-heading"
          className="font-heading text-2xl leading-none font-extrabold text-foreground uppercase"
        >
          Workdesk
        </h2>
        <div className="max-w-full min-w-0 overflow-x-auto">
          <TabsList className="h-9 rounded-md">
            {tabs.map((t, n) => (
              <TabsTrigger
                key={t.value}
                value={t.value}
                className="flex-none gap-1.5 rounded-[5px] px-3"
              >
                <span
                  className="font-mono text-[11px] text-muted-foreground tabular-nums"
                  aria-hidden="true"
                >
                  {n + 1}
                </span>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </div>

      <TabsContent value="requests" className={PANEL}>
        <EventRequestsTab
          eventId={eventId}
          orgId={orgId}
          canOverride={canAllocate}
          allocatorOrg={canAllocate || canCommitOwn ? orgId : undefined}
          ownStockOnly={!canAllocate}
          showSuggestions={showSuggestions}
        />
      </TabsContent>
      <TabsContent value="allocation" className={PANEL}>
        <AllocationSection
          orgId={orgId}
          eventId={eventId}
          canAllocate={canAllocate}
          canCommitOwn={canCommitOwn}
          canDecide={canDecide}
          focusProposal={search.get("proposal")}
        />
      </TabsContent>
      <TabsContent value="missions" className={PANEL}>
        <EventMissionsMap
          orgId={orgId}
          eventId={eventId}
          isLead={isLead}
          event={detail}
        />
      </TabsContent>
    </Tabs>
  );
}
