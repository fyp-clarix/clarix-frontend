"use client";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LightbulbIcon } from "lucide-react";
import Link from "next/link";
import { useEventUrgency } from "../../queries";
import { UrgencyList } from "./urgency-list";

/**
 * The event workspace's "Requests by urgency": every open request scored by the triage agent, most urgent first.
 * Members of organizations taking part read it; the lead's lead coordinators can override a score and reach the
 * event's suggestions from here.
 */
export function EventUrgencySection({ eventId, orgId, canOverride, showSuggestions }: { eventId: string; orgId: string; canOverride: boolean; showSuggestions: boolean }) {
  const urgency = useEventUrgency(eventId);
  // 403/404: this organization can't read it; leave the section out rather than show an error.
  if (urgency.isError) return null;

  return (
    <section aria-labelledby="urgency-heading" className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="urgency-heading" className="font-heading text-2xl leading-none font-extrabold text-foreground uppercase">
          Requests by urgency
        </h2>
        {showSuggestions && (
          <Link href={`/organizations/${orgId}/workspace/suggestions?event=${eventId}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-sm")}>
            <LightbulbIcon aria-hidden="true" />
            Suggestions
          </Link>
        )}
      </div>
      <UrgencyList
        items={urgency.data}
        isLoading={urgency.isLoading}
        canOverride={canOverride}
        hrefFor={(id) => `/events/${eventId}?request=${id}`}
        empty="No open request has been scored yet."
      />
    </section>
  );
}
