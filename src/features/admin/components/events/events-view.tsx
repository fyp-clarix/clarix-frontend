"use client";

import { Pager } from "@/components/table/pager";
import {
  tableHeadClass,
  TableMessageRow,
  TableSkeletonRows,
} from "@/components/table/table-parts";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CreateEventDialog } from "@/features/event/components/dialogs/create-event-dialog";
import { InviteOrganizationDialog } from "@/features/event/components/dialogs/invite-organization-dialog";
import { StatusLabel } from "@/features/event/components/status-label";
import { EVENT_STATUS } from "@/features/event/constants";
import type { CreateEventOutput } from "@/features/event/form-schemas";
import type { EventStatus, EventSummary } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ArrowRightIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useCreateEvent, useEvents, useInviteLead } from "../../queries";

const PAGE_SIZE = 20;
type Tab = "all" | Extract<EventStatus, "AWAITING_LEAD" | "ACTIVE">;
const EMPTY: Record<Tab, string> = {
  all: "No events yet. Create one to start a relief operation.",
  AWAITING_LEAD: "No event is waiting for a lead.",
  ACTIVE: "No active events.",
};

/** /admin/events: official events, which only the system admin creates, and inviting each one's lead. */
export function EventsView() {
  const [tab, setTab] = useState<Tab>("all");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [invitingFor, setInvitingFor] = useState<EventSummary | null>(null);

  const events = useEvents({
    status: tab === "all" ? undefined : tab,
    page,
    pageSize: PAGE_SIZE,
  });
  const create = useCreateEvent();
  const inviteLead = useInviteLead();

  async function createEvent(values: CreateEventOutput, cover: File | null) {
    const { event, coverSaved } = await create.mutateAsync({
      body: values,
      cover,
    });
    if (!coverSaved)
      toast.warning(
        `${event.title} was created, but its cover didn't upload. Add it from the event's page.`,
      );
    toast.success(`${event.title} created. Invite its lead next.`);
  }

  // A 409 (a lead invitation is already waiting) is shown inside the dialog.
  async function invite(organizationId: string) {
    if (!invitingFor) return;
    const participation = await inviteLead.mutateAsync({
      eventId: invitingFor.id,
      organizationId,
    });
    toast.success(`Invited ${participation.organization.name} to lead`);
  }

  const columns = 4;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
          Events
        </h1>
        <Button
          className="h-10 rounded-sm px-4"
          onClick={() => setCreating(true)}
        >
          <PlusIcon aria-hidden="true" />
          New event
        </Button>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as Tab);
          setPage(1);
        }}
      >
        <TabsList variant="line">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="AWAITING_LEAD">Awaiting lead</TabsTrigger>
          <TabsTrigger value="ACTIVE">Active</TabsTrigger>
        </TabsList>
      </Tabs>

      <div
        className={cn(
          "overflow-x-auto rounded-sm border border-border bg-card transition-opacity",
          events.isPlaceholderData && "opacity-60",
        )}
        aria-busy={events.isPlaceholderData}
      >
        <Table className="min-w-[640px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className={cn(tableHeadClass, "pl-5")}>
                Event
              </TableHead>
              <TableHead className={tableHeadClass}>Status</TableHead>
              <TableHead className={tableHeadClass}>Created</TableHead>
              <TableHead className={cn(tableHeadClass, "pr-5 text-right")}>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.isLoading ? (
              <TableSkeletonRows columns={columns} />
            ) : events.isError ? (
              <TableMessageRow colSpan={columns}>
                <p className="text-sm text-muted-foreground">
                  Couldn&apos;t load events.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 rounded-sm"
                  onClick={() => events.refetch()}
                >
                  Retry
                </Button>
              </TableMessageRow>
            ) : !events.data?.items.length ? (
              <TableMessageRow colSpan={columns}>
                <p className="text-sm text-muted-foreground">{EMPTY[tab]}</p>
              </TableMessageRow>
            ) : (
              events.data.items.map((event) => (
                <TableRow key={event.id}>
                  <TableCell className="max-w-96 py-3 pl-5">
                    <Link
                      href={`/admin/events/${event.id}`}
                      className="group inline-flex max-w-full items-center gap-1.5 font-medium text-foreground hover:underline"
                    >
                      <span className="truncate">{event.title}</span>
                      <ArrowRightIcon
                        className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </TableCell>
                  <TableCell>
                    <StatusLabel status={EVENT_STATUS[event.status]} />
                    {event.pendingLead && (
                      <div className="mt-0.5 max-w-56 truncate text-xs text-muted-foreground">
                        Waiting for {event.pendingLead.organizationName}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                    {dateFormat.format(new Date(event.createdAt))}
                  </TableCell>
                  <TableCell className="pr-5 text-right">
                    {event.status === "AWAITING_LEAD" && (
                      // One lead invitation can wait at a time; it frees up once that organization declines.
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-sm"
                        disabled={event.pendingLead !== null}
                        title={
                          event.pendingLead
                            ? `Waiting for ${event.pendingLead.organizationName} to answer`
                            : undefined
                        }
                        onClick={() => setInvitingFor(event)}
                        aria-label={
                          event.pendingLead
                            ? `Lead invitation sent for ${event.title}`
                            : `Invite a lead for ${event.title}`
                        }
                      >
                        {event.pendingLead ? "Invited" : "Invite lead"}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Pager
        page={page}
        pageSize={PAGE_SIZE}
        total={events.data?.total ?? 0}
        onPage={setPage}
      />

      <CreateEventDialog
        open={creating}
        onClose={() => setCreating(false)}
        onSubmit={createEvent}
      />
      <InviteOrganizationDialog
        open={invitingFor !== null}
        title="Invite a lead"
        description={`One of its lead coordinators accepts voluntarily, and ${invitingFor?.title ?? "the event"} becomes active. One lead invitation can wait at a time.`}
        submitLabel="Invite to lead"
        onClose={() => setInvitingFor(null)}
        onSubmit={invite}
      />
    </div>
  );
}
