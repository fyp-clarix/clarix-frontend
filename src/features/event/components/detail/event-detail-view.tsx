"use client";

import { BackLink } from "@/components/layout/back-link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EventCover } from "@/components/display/event-cover";
import { OrgTileGrid } from "@/components/display/org-tile-grid";
import { ApiError, type EventDetail } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { plural } from "@/lib/quantity";
import type { ReactNode } from "react";
import { EVENT_STATUS, PARTICIPATION_ROLE_LABEL, PARTICIPATION_STATUS } from "../../constants";
import { useEventDetail } from "../../queries";
import { StatusLabel } from "../status-label";
import { DeclaredStock } from "./declared-stock";

const sectionHeading = "font-heading text-2xl leading-none font-extrabold text-foreground uppercase";

type EventDetailViewProps = {
  eventId: string;
  backHref: string;
  backLabel: string;
  /** The caller's own action for this event, such as inviting the lead or a participant. */
  action?: (event: EventDetail) => ReactNode;
  /** Shown between the declared stock and "Organized by", such as the lead's allocation. */
  beforeOrganizations?: ReactNode;
  /** Shown right under the title, such as the lead's allocation. */
  afterHeader?: ReactNode;
  /** On the description's row, at its end, such as the AI briefing button. */
  besideDescription?: ReactNode;
};

/** One event for the system admin or an organization in it: who leads, who takes part, and the stock they declared. */
export function EventDetailView({ eventId, backHref, backLabel, action, beforeOrganizations, afterHeader, besideDescription }: EventDetailViewProps) {
  const detail = useEventDetail(eventId);

  if (detail.isLoading) {
    return (
      <div className="grid gap-4.5" aria-busy="true">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-12 w-96 max-w-full" />
        <Skeleton className="h-22 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (detail.isError || !detail.data) {
    // 404 also covers an event the caller can't see; the backend doesn't say which.
    const missing = detail.error instanceof ApiError && detail.error.status === 404;
    return (
      <div className="grid max-w-md gap-3 pt-6">
        <BackLink fallback={backHref} label={backLabel} className="-ml-0.5 justify-self-start" />
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">{missing ? "Event not found" : "Couldn't load this event"}</h1>
        {missing ? (
          <p className="text-sm text-muted-foreground">It doesn&apos;t exist, or your organization isn&apos;t invited to it.</p>
        ) : (
          <Button variant="outline" size="sm" className="justify-self-start rounded-sm" onClick={() => detail.refetch()}>
            Retry
          </Button>
        )}
      </div>
    );
  }

  const { event, participations } = detail.data;
  const stock = participations.flatMap((p) => p.contributions.map((contribution) => ({ contribution, owner: p.organization })));

  return (
    <div className="grid gap-6">
      <BackLink fallback={backHref} label={backLabel} className="-ml-0.5 justify-self-start" />

      <EventCover url={event.coverUrl} title={event.title} priority className="aspect-[21/9] w-full rounded-sm border border-border sm:aspect-[21/7]" />

      <header className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h1 className="min-w-0 font-heading text-[clamp(2.2rem,5vw,3.2rem)] leading-[0.95] font-extrabold text-balance text-foreground uppercase">{event.title}</h1>
          {action?.(detail.data)}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <StatusLabel status={EVENT_STATUS[event.status]} />
          <span className="font-mono text-xs text-muted-foreground tabular-nums">Created {dateFormat.format(new Date(event.createdAt))}</span>
        </div>
        {(event.description || besideDescription) && (
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            {event.description && <p className="max-w-prose min-w-0 flex-1 text-sm text-muted-foreground">{event.description}</p>}
            {besideDescription && <div className="shrink-0">{besideDescription}</div>}
          </div>
        )}
      </header>

      {afterHeader}

      <section aria-labelledby="stock-heading" className="grid gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="stock-heading" className={sectionHeading}>
            Declared stock
          </h2>
          <span className="font-mono text-xs text-muted-foreground">{plural(stock.length, "line")} · labelled by owner</span>
        </div>
        <DeclaredStock stock={stock} />
      </section>

      {beforeOrganizations}

      <section aria-labelledby="organizations-heading" className="grid gap-3">
        <h2 id="organizations-heading" className={sectionHeading}>
          Organized by
        </h2>
        {participations.length === 0 ? (
          <p className="rounded-sm border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">No organization has been invited yet.</p>
        ) : (
          <OrgTileGrid
            orgs={participations.map((p) => ({
              id: p.organization.id,
              name: p.organization.name,
              logoUrl: p.organization.logoUrl,
              lead: p.role === "LEAD",
              // Pending and declined invitations show their state; active ones their role.
              caption: p.status === "ACTIVE" ? PARTICIPATION_ROLE_LABEL[p.role] : `${PARTICIPATION_ROLE_LABEL[p.role]} · ${PARTICIPATION_STATUS[p.status].label}`,
            }))}
          />
        )}
      </section>
    </div>
  );
}
