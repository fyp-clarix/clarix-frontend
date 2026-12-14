"use client";

import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { SuggestionsList } from "./suggestions-list";

/**
 * Workspace → Suggestions: what the agents suggest for this organization to review. The event lead's lead
 * coordinators see stock matches, shortages and duplicate flags; a contributing organization's coordinators see
 * volunteer suggestions. Nothing changes until a person approves. ?event= narrows to one event, ?focus= outlines one.
 */
export function SuggestionsView() {
  const { orgId } = useParams<{ orgId: string }>();
  const search = useSearchParams();
  const eventId = search.get("event") ?? undefined;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
          Suggestions
        </h1>
        <p className="mt-3 max-w-prose text-sm text-muted-foreground">
          The agents read the events your organization reviews and suggest what
          to do, with their reasoning. Nothing changes until you approve; an
          approved stock suggestion still needs each owner to accept.
        </p>
        {eventId && (
          <p className="mt-2 text-sm">
            One event only ·{" "}
            <Link
              href={`/organizations/${orgId}/workspace/suggestions`}
              className="font-medium text-primary underline-offset-2 hover:underline"
            >
              Show all events
            </Link>
          </p>
        )}
      </div>
      <SuggestionsList
        orgId={orgId}
        eventId={eventId}
        focus={search.get("focus")}
        empty="No suggestions with this status."
      />
    </div>
  );
}
