"use client";

import { tableHeadClass, TableMessageRow, TableSkeletonRows } from "@/components/table/table-parts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { errorMessage, type AcceptInvitationBody, type OrganizationParticipation } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ArrowRightIcon, CrownIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { EVENT_STATUS, PARTICIPATION_ROLE_LABEL } from "../../constants";
import { canAcceptInvitation, canDeclineInvitation } from "../../lib/permissions";
import { useAcceptInvitation, useDeclineInvitation, useParticipations } from "../../queries";
import { AcceptInvitationDialog } from "../dialogs/accept-invitation-dialog";
import { DeclineInvitationDialog } from "../dialogs/decline-invitation-dialog";
import { StatusLabel } from "../status-label";

const sectionHeading = "font-heading text-2xl leading-none font-extrabold text-foreground uppercase";

/** Workspace → Events: invitations waiting for an answer, and the events the organization takes part in. */
export function EventsView() {
  const { orgId } = useParams<{ orgId: string }>();
  const role = useAuth().account?.membership?.role;
  const participations = useParticipations(orgId);
  const accept = useAcceptInvitation(orgId);
  const decline = useDeclineInvitation(orgId);
  const [accepting, setAccepting] = useState<OrganizationParticipation | null>(null);
  const [declining, setDeclining] = useState<OrganizationParticipation | null>(null);

  const items = participations.data?.items ?? [];
  const invitations = items.filter((p) => p.status === "PENDING");
  const active = items.filter((p) => p.status === "ACTIVE");
  const base = `/organizations/${orgId}/workspace/events`;

  // The dialog shows 400s and 409s itself.
  async function acceptInvitation(invitation: OrganizationParticipation, body: AcceptInvitationBody) {
    await accept.mutateAsync({ participationId: invitation.id, body });
    toast.success(invitation.role === "LEAD" ? `You now lead ${invitation.event.title}` : `Joined ${invitation.event.title}`);
  }

  async function declineInvitation(invitation: OrganizationParticipation) {
    try {
      await decline.mutateAsync(invitation.id);
      toast.success(`Declined ${invitation.event.title}`);
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't decline the invitation. Try again."));
    } finally {
      setDeclining(null);
    }
  }

  if (participations.isError) {
    return (
      <div className="grid justify-items-center gap-3 rounded-sm border border-border bg-card px-4 py-14 text-center">
        <p className="text-sm text-muted-foreground">Couldn&apos;t load your events.</p>
        <Button variant="outline" size="sm" className="rounded-sm" onClick={() => participations.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-8">
      <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">Events</h1>

      <section aria-labelledby="invitations-heading" className="grid gap-3">
        <h2 id="invitations-heading" className={sectionHeading}>
          Invitations
        </h2>
        {participations.isLoading ? (
          <Skeleton className="h-28 w-full" />
        ) : invitations.length === 0 ? (
          <p className="rounded-sm border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">No invitations waiting.</p>
        ) : (
          <ul className="grid gap-3">
            {invitations.map((invitation) => {
              const isLead = invitation.role === "LEAD";
              const mayAccept = role !== undefined && canAcceptInvitation(role, invitation.role);
              const mayDecline = role !== undefined && canDeclineInvitation(role);
              return (
                <li
                  key={invitation.id}
                  className={cn("grid gap-4 rounded-sm border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5", isLead ? "border-primary/50" : "border-border")}
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                      {isLead && <CrownIcon className="size-3.5 text-primary" aria-hidden="true" />}
                      {isLead ? "Invited to lead" : "Invited to take part"} · {dateFormat.format(new Date(invitation.invitedAt))}
                    </p>
                    <Link href={`${base}/${invitation.event.id}`} className="mt-1.5 block truncate font-heading text-2xl leading-tight font-extrabold text-foreground uppercase hover:underline">
                      {invitation.event.title}
                    </Link>
                    {isLead && !mayAccept && <p className="mt-1 text-sm text-muted-foreground">Only a lead coordinator can accept leadership.</p>}
                  </div>
                  {(mayAccept || mayDecline) && (
                    <div className="flex gap-2 sm:justify-end">
                      {mayAccept && (
                        <Button className="h-10 rounded-sm px-4" onClick={() => setAccepting(invitation)}>
                          {isLead ? "Accept leadership" : "Accept"}
                        </Button>
                      )}
                      {mayDecline && (
                        <Button variant="ghost" className="h-10 rounded-sm px-4 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setDeclining(invitation)}>
                          Decline
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="taking-part-heading" className="grid gap-3">
        <h2 id="taking-part-heading" className={sectionHeading}>
          Taking part
        </h2>
        <div className="overflow-x-auto rounded-sm border border-border bg-card">
          <Table className="min-w-[600px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className={cn(tableHeadClass, "pl-5")}>Event</TableHead>
                <TableHead className={tableHeadClass}>Your role</TableHead>
                <TableHead className={tableHeadClass}>Event status</TableHead>
                <TableHead className={cn(tableHeadClass, "pr-5")}>Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {participations.isLoading ? (
                <TableSkeletonRows columns={4} rows={3} />
              ) : active.length === 0 ? (
                <TableMessageRow colSpan={4}>
                  <p className="text-sm text-muted-foreground">Your organization isn&apos;t taking part in any event yet.</p>
                </TableMessageRow>
              ) : (
                active.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="max-w-80 py-3 pl-5">
                      <Link href={`${base}/${p.event.id}`} className="group inline-flex max-w-full items-center gap-1.5 font-medium text-foreground hover:underline">
                        <span className="truncate">{p.event.title}</span>
                        <ArrowRightIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{PARTICIPATION_ROLE_LABEL[p.role]}</TableCell>
                    <TableCell>
                      <StatusLabel status={EVENT_STATUS[p.event.status]} />
                    </TableCell>
                    <TableCell className="pr-5 font-mono text-xs text-muted-foreground tabular-nums">{p.acceptedAt ? dateFormat.format(new Date(p.acceptedAt)) : "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      <AcceptInvitationDialog orgId={orgId} invitation={accepting} onClose={() => setAccepting(null)} onSubmit={acceptInvitation} />
      <DeclineInvitationDialog invitation={declining} pending={decline.isPending} onClose={() => setDeclining(null)} onConfirm={declineInvitation} />
    </div>
  );
}
