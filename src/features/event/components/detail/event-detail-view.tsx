"use client";

import { BackLink } from "@/components/layout/back-link";
import { tableHeadClass, TableMessageRow } from "@/components/table/table-parts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { EventCover } from "@/components/display/event-cover";
import { ItemImage } from "@/features/organization/components/inventory/item-image";
import { TYPE_LABEL } from "@/features/organization/constants";
import { ApiError, type EventDetail } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { formatQuantity, plural } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { CrownIcon } from "lucide-react";
import type { ReactNode } from "react";
import { EVENT_STATUS, PARTICIPATION_ROLE_LABEL, PARTICIPATION_STATUS } from "../../constants";
import { useEventDetail } from "../../queries";
import { StatusLabel } from "../status-label";

const label = "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";
const sectionHeading = "font-heading text-2xl leading-none font-extrabold text-foreground uppercase";

type EventDetailViewProps = {
  eventId: string;
  backHref: string;
  backLabel: string;
  /** The caller's own action for this event, such as inviting the lead or a participant. */
  action?: (event: EventDetail) => ReactNode;
};

/** One event for the system admin or an organization in it: who leads, who takes part, and the stock they declared. */
export function EventDetailView({ eventId, backHref, backLabel, action }: EventDetailViewProps) {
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

  const { event, lead, participations } = detail.data;
  const taking = participations.filter((p) => p.status === "ACTIVE");
  const stock = participations.flatMap((p) => p.contributions.map((contribution) => ({ contribution, owner: p.organization })));
  const pendingLead = participations.find((p) => p.role === "LEAD" && p.status === "PENDING");

  return (
    <div className="grid gap-6">
      <BackLink fallback={backHref} label={backLabel} className="-ml-0.5 justify-self-start" />

      <EventCover url={event.coverUrl} title={event.title} priority className="max-h-72 rounded-sm border border-border" />

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <StatusLabel status={EVENT_STATUS[event.status]} />
            <span className="font-mono text-xs text-muted-foreground tabular-nums">Created {dateFormat.format(new Date(event.createdAt))}</span>
          </div>
          <h1 className="mt-2 font-heading text-[clamp(2.2rem,5vw,3.2rem)] leading-[0.95] font-extrabold text-balance text-foreground uppercase">{event.title}</h1>
          {event.description && <p className="mt-3 max-w-prose text-sm text-muted-foreground">{event.description}</p>}
        </div>
        {action?.(detail.data)}
      </header>

      <section aria-label="Summary" className="flex flex-wrap overflow-hidden rounded-sm border border-border bg-card">
        <div className="-ml-px grid flex-[2_1_16rem] content-start gap-1.5 border-l border-border px-4 py-3.5">
          <span className={label}>Lead</span>
          {lead ? (
            <span className="flex items-center gap-2 text-foreground">
              <EntityAvatar url={lead.avatarUrl} id={lead.accountId} name={lead.displayName} size={24} />
              <span className="min-w-0 truncate">
                <span className="font-medium">{lead.organizationName}</span>
                <span className="text-muted-foreground"> · {lead.displayName}</span>
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground">{pendingLead ? `Waiting for ${pendingLead.organization.name} to accept` : "No lead invited yet"}</span>
          )}
        </div>
        <div className="-ml-px grid flex-[1_1_9rem] content-start gap-1.5 border-l border-border px-4 py-3.5">
          <span className={label}>Taking part</span>
          <span className="font-mono text-2xl leading-tight font-medium text-foreground tabular-nums">{taking.length}</span>
        </div>
        <div className="-ml-px grid flex-[1_1_9rem] content-start gap-1.5 border-l border-border px-4 py-3.5">
          <span className={label}>Stock lines</span>
          <span className="font-mono text-2xl leading-tight font-medium text-foreground tabular-nums">{stock.length}</span>
        </div>
      </section>

      <section aria-labelledby="organizations-heading" className="grid gap-3">
        <h2 id="organizations-heading" className={sectionHeading}>
          Organizations
        </h2>
        <div className="overflow-x-auto rounded-sm border border-border bg-card">
          <Table className="min-w-[680px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className={cn(tableHeadClass, "pl-5")}>Organization</TableHead>
                <TableHead className={tableHeadClass}>Role</TableHead>
                <TableHead className={tableHeadClass}>Status</TableHead>
                <TableHead className={tableHeadClass}>Invited</TableHead>
                <TableHead className={cn(tableHeadClass, "pr-5")}>Accepted</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {participations.length === 0 ? (
                <TableMessageRow colSpan={5}>
                  <p className="text-sm text-muted-foreground">No organization has been invited yet.</p>
                </TableMessageRow>
              ) : (
                participations.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="max-w-72 py-3 pl-5">
                      <div className="flex min-w-0 items-center gap-3">
                        <EntityAvatar url={p.organization.logoUrl} id={p.organization.id} name={p.organization.name} size={32} kind="organization" />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-foreground">{p.organization.name}</div>
                          <div className="font-mono text-xs text-muted-foreground">{TYPE_LABEL[p.organization.type]}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        {p.role === "LEAD" && <CrownIcon className="size-3.5 text-primary" aria-hidden="true" />}
                        {PARTICIPATION_ROLE_LABEL[p.role]}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusLabel status={PARTICIPATION_STATUS[p.status]} />
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">{dateFormat.format(new Date(p.invitedAt))}</TableCell>
                    <TableCell className="pr-5 font-mono text-xs text-muted-foreground tabular-nums">{p.acceptedAt ? dateFormat.format(new Date(p.acceptedAt)) : "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      <section aria-labelledby="stock-heading" className="grid gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="stock-heading" className={sectionHeading}>
            Declared stock
          </h2>
          <span className="font-mono text-xs text-muted-foreground">{plural(stock.length, "line")} · labelled by owner</span>
        </div>
        <div className="overflow-x-auto rounded-sm border border-border bg-card">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className={cn(tableHeadClass, "pl-5")}>Item</TableHead>
                <TableHead className={tableHeadClass}>Owner</TableHead>
                <TableHead className={tableHeadClass}>Site</TableHead>
                <TableHead className={cn(tableHeadClass, "text-right")}>Declared</TableHead>
                <TableHead className={cn(tableHeadClass, "pr-5 text-right")}>Unassigned</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stock.length === 0 ? (
                <TableMessageRow colSpan={5}>
                  <p className="text-sm text-muted-foreground">No stock declared yet. Organizations declare stock when they accept.</p>
                </TableMessageRow>
              ) : (
                stock.map(({ contribution: c, owner }) => (
                  <TableRow key={c.id}>
                    <TableCell className="max-w-72 py-3 pl-5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ItemImage url={c.inventory.imageUrl} categoryCode={c.inventory.category.code} name={c.inventory.name} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-foreground">{c.inventory.name}</div>
                          <div className="truncate text-xs text-muted-foreground">{c.inventory.category.name}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-48 truncate text-sm text-foreground">{owner.name}</TableCell>
                    <TableCell className="max-w-48 truncate text-sm text-muted-foreground">{c.inventory.location.name}</TableCell>
                    <TableCell className="text-right font-mono text-sm text-foreground tabular-nums">
                      {formatQuantity(c.contributedQuantity)} <span className="text-xs text-muted-foreground">{c.inventory.unit}</span>
                    </TableCell>
                    <TableCell className="pr-5 text-right font-mono text-sm text-foreground tabular-nums">
                      {formatQuantity(c.remainingQuantity)} <span className="text-xs text-muted-foreground">{c.inventory.unit}</span>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
