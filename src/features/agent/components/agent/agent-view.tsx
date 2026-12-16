"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useAgentTab, type AgentTab } from "../../hooks/use-agent-tab";
import { SUGGESTIONS_PAGE_SIZE, useRecommendations } from "../../queries";
import { ActionHistory } from "../history/action-history";
import { SuggestionsList } from "../suggestions/suggestions-list";

/**
 * Workspace → Agent: Sirius for this organization, in two views. "Needs you" is what waits for a decision: stock
 * matches, shortages and flags for the event lead's lead coordinators, volunteer suggestions for a contributing
 * organization's coordinators; nothing changes until a person approves. "History" is what Sirius carried out once
 * someone did. ?tab=history opens the history, ?event= narrows both to one event, ?focus= outlines one suggestion.
 */
export function AgentView() {
  const { orgId } = useParams<{ orgId: string }>();
  const search = useSearchParams();
  const eventId = search.get("event") ?? undefined;
  const [tab, setTab] = useAgentTab();
  // The first page of the pending list, which "Needs you" reads too: one request, and the count for its tab.
  const pending = useRecommendations({
    status: "PENDING",
    eventId,
    page: 1,
    pageSize: SUGGESTIONS_PAGE_SIZE,
  });
  const waiting = pending.data?.total ?? 0;

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => setTab(value as AgentTab)}
      className="grid gap-6"
    >
      <div className="grid gap-4">
        <div>
          <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
            Agent
          </h1>
          <p className="mt-3 max-w-prose text-sm text-muted-foreground">
            Sirius reads the events your organization works on and suggests what
            to do. Nothing changes until someone here approves; what it did
            after an approval is kept in the history.
          </p>
          {eventId && tab === "needs-you" && (
            <p className="mt-2 text-sm">
              One event only ·{" "}
              <Link
                href={`/organizations/${orgId}/workspace/agent`}
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                Show all events
              </Link>
            </p>
          )}
        </div>
        <TabsList className="h-9 rounded-md">
          <TabsTrigger
            value="needs-you"
            className="flex-none gap-1.5 rounded-[5px] px-3"
          >
            Needs you
            {waiting > 0 && (
              <span className="rounded-full bg-primary px-1.5 py-px font-mono text-[10.5px] font-semibold text-primary-foreground tabular-nums">
                <span className="sr-only">, </span>
                {waiting}
                <span className="sr-only"> waiting</span>
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="history" className="flex-none rounded-[5px] px-3">
            History
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="needs-you">
        <SuggestionsList
          orgId={orgId}
          eventId={eventId}
          focus={search.get("focus")}
          empty="No suggestions with this status."
        />
      </TabsContent>
      <TabsContent value="history">
        <ActionHistory orgId={orgId} eventId={eventId} />
      </TabsContent>
    </Tabs>
  );
}
