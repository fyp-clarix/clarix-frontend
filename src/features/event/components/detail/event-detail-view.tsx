"use client";

import { BackLink } from "@/components/layout/back-link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EventCover } from "@/components/display/event-cover";
import { OrgStack } from "@/components/display/org-stack";
import { OrgTileGrid } from "@/components/display/org-tile-grid";
import { ApiError, type EventDetail } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { plural } from "@/lib/quantity";
import type { ReactNode } from "react";
import {
  EVENT_STATUS,
  PARTICIPATION_ROLE_LABEL,
  PARTICIPATION_STATUS,
} from "../../constants";
import { useEventDetail } from "../../queries";
import { StatusLabel } from "../status-label";
import { DeclaredStock } from "./declared-stock";
import { EventActionsMenu, type EventAction } from "./event-actions-menu";

const sectionHeading =
  "font-heading text-2xl leading-none font-extrabold text-foreground uppercase";

type EventDetailViewProps = {
  eventId: string;
  backHref: string;
  backLabel: string;
  /** The caller's actions for this event, such as inviting an organization; they sit behind the header's three-dot menu. */
  actions?: (event: EventDetail) => EventAction[];
  /** In the declared stock section's heading, such as Declare stock. */
  stockAction?: ReactNode;
  /** Shown between the declared stock and "Organized by", such as the lead's allocation. */
  beforeOrganizations?: ReactNode;
  /** Shown right under the title, such as the lead's allocation. */
  afterHeader?: ReactNode;
  /** Beside the actions in the header, such as the AI briefing button. */
  besideDescription?: ReactNode;
  /** Who takes part as a row of pictures in the header, in place of the "Organized by" section at the foot. */
  organizationsInHeader?: boolean;
};

/** One event for the system admin or an organization in it: who leads, who takes part, and the stock they declared. */
export function EventDetailView({
  eventId,
  backHref,
  backLabel,
  actions,
  stockAction,
  beforeOrganizations,
  afterHeader,
  besideDescription,
  organizationsInHeader = false,
}: EventDetailViewProps) {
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
    const missing =
      detail.error instanceof ApiError && detail.error.status === 404;
    return (
      <div className="grid max-w-md gap-3 pt-6">
        <BackLink
          fallback={backHref}
          label={backLabel}
          className="-ml-0.5 justify-self-start"
        />
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">
          {missing ? "Event not found" : "Couldn't load this event"}
        </h1>
        {missing ? (
          <p className="text-sm text-muted-foreground">
            It doesn&apos;t exist, or your organization isn&apos;t invited to
            it.
          </p>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="justify-self-start rounded-sm"
            onClick={() => detail.refetch()}
          >
            Retry
          </Button>
        )}
      </div>
    );
  }

  const { event, participations } = detail.data;
  const stock = participations.flatMap((p) =>
    p.contributions.map((contribution) => ({
      contribution,
      owner: p.organization,
    })),
  );

  return (
    // Generous room between the desk's sections; the back link stays close to the header it belongs to.
    <div className="grid gap-12 sm:gap-14">
      <div className="grid gap-4">
        <BackLink
          fallback={backHref}
          label={backLabel}
          className="-ml-0.5 justify-self-start"
        />

        {/* A desk header: the cover beside what the event is, where it stands, and what to do next. */}
        <header className="grid gap-5 rounded-sm border border-border bg-card p-3 sm:p-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6">
          <EventCover
            url={event.coverUrl}
            title={event.title}
            priority
            className="aspect-video w-full rounded-sm lg:aspect-auto lg:h-full lg:min-h-60"
          />
          <div className="flex min-w-0 flex-col gap-4 lg:py-1">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <StatusLabel status={EVENT_STATUS[event.status]} />
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                Created {dateFormat.format(new Date(event.createdAt))}
              </span>
            </div>
            <h1 className="font-heading text-[clamp(2rem,4vw,3rem)] leading-[0.95] font-extrabold text-balance text-foreground uppercase">
              {event.title}
            </h1>
            {event.description && (
              <p className="line-clamp-4 max-w-prose text-sm text-muted-foreground">
                {event.description}
              </p>
            )}
            {organizationsInHeader && (
              <OrgStack
                orgs={participations
                  .filter(
                    (p) => p.status === "ACTIVE" || p.status === "PENDING",
                  )
                  .map((p) => ({
                    id: p.organization.id,
                    name: p.organization.name,
                    logoUrl: p.organization.logoUrl,
                    lead: p.role === "LEAD",
                    muted: p.status !== "ACTIVE",
                    caption:
                      p.status === "ACTIVE"
                        ? PARTICIPATION_ROLE_LABEL[p.role]
                        : `${PARTICIPATION_ROLE_LABEL[p.role]} · ${PARTICIPATION_STATUS[p.status].label}`,
                  }))}
              />
            )}
            {/* One visible button (the AI briefing) and the rest behind the three dots. */}
            {(actions || besideDescription) && (
              <div className="mt-auto flex flex-wrap items-center gap-2">
                {besideDescription}
                <EventActionsMenu actions={actions?.(detail.data) ?? []} />
              </div>
            )}
          </div>
        </header>
      </div>

      {afterHeader}

      <section aria-labelledby="stock-heading" className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="stock-heading" className={sectionHeading}>
            Declared stock
          </h2>
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-xs text-muted-foreground">
              {plural(stock.length, "line")} · labelled by owner
            </span>
            {stockAction}
          </span>
        </div>
        <DeclaredStock stock={stock} />
      </section>

      {beforeOrganizations}

      {!organizationsInHeader && (
        <section aria-labelledby="organizations-heading" className="grid gap-3">
          <h2 id="organizations-heading" className={sectionHeading}>
            Organized by
          </h2>
          {participations.length === 0 ? (
            <p className="rounded-sm border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              No organization has been invited yet.
            </p>
          ) : (
            <OrgTileGrid
              orgs={participations.map((p) => ({
                id: p.organization.id,
                name: p.organization.name,
                logoUrl: p.organization.logoUrl,
                lead: p.role === "LEAD",
                // Pending and declined invitations show their state; active ones their role.
                caption:
                  p.status === "ACTIVE"
                    ? PARTICIPATION_ROLE_LABEL[p.role]
                    : `${PARTICIPATION_ROLE_LABEL[p.role]} · ${PARTICIPATION_STATUS[p.status].label}`,
              }))}
            />
          )}
        </section>
      )}
    </div>
  );
}
