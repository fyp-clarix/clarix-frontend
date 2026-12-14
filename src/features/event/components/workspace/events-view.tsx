"use client";

import { EventCover } from "@/components/display/event-cover";
import {
  InvitationsLink,
  InvitationsModal,
} from "@/components/display/list-modal";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/hooks/use-auth";
import {
  errorMessage,
  type AcceptInvitationBody,
  type OrganizationParticipation,
} from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CrownIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { EVENT_STATUS, PARTICIPATION_ROLE_LABEL } from "../../constants";
import {
  canAcceptInvitation,
  canDeclineInvitation,
} from "../../lib/permissions";
import {
  useAcceptInvitation,
  useDeclineInvitation,
  useParticipations,
} from "../../queries";
import { AcceptInvitationDialog } from "../dialogs/accept-invitation-dialog";
import { DeclineInvitationDialog } from "../dialogs/decline-invitation-dialog";
import { StatusLabel } from "../status-label";

const sectionHeading =
  "font-heading text-2xl leading-none font-extrabold text-foreground uppercase";

/** Workspace → Events: invitations waiting for an answer, and the events the organization takes part in. */
export function EventsView() {
  const { orgId } = useParams<{ orgId: string }>();
  const role = useAuth().account?.membership?.role;
  const participations = useParticipations(orgId);
  const accept = useAcceptInvitation(orgId);
  const decline = useDeclineInvitation(orgId);
  const [accepting, setAccepting] = useState<OrganizationParticipation | null>(
    null,
  );
  const [declining, setDeclining] = useState<OrganizationParticipation | null>(
    null,
  );
  const [showInvitations, setShowInvitations] = useState(false);

  const items = participations.data?.items ?? [];
  const invitations = items.filter((p) => p.status === "PENDING");
  const active = items.filter((p) => p.status === "ACTIVE");
  const base = `/organizations/${orgId}/workspace/events`;

  // The dialog shows 400s and 409s itself.
  async function acceptInvitation(
    invitation: OrganizationParticipation,
    body: AcceptInvitationBody,
  ) {
    await accept.mutateAsync({ participationId: invitation.id, body });
    toast.success(
      invitation.role === "LEAD"
        ? `You now lead ${invitation.event.title}`
        : `Joined ${invitation.event.title}`,
    );
  }

  async function declineInvitation(invitation: OrganizationParticipation) {
    try {
      await decline.mutateAsync(invitation.id);
      toast.success(`Declined ${invitation.event.title}`);
    } catch (error) {
      toast.error(
        errorMessage(error, "Couldn't decline the invitation. Try again."),
      );
    } finally {
      setDeclining(null);
    }
  }

  if (participations.isError) {
    return (
      <div className="grid justify-items-center gap-3 rounded-sm border border-border bg-card px-4 py-14 text-center">
        <p className="text-sm text-muted-foreground">
          Couldn&apos;t load your events.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="rounded-sm"
          onClick={() => participations.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
          Events
        </h1>
        <InvitationsLink
          count={invitations.length}
          loading={participations.isLoading}
          onOpen={() => setShowInvitations(true)}
        />
      </div>

      <InvitationsModal
        open={showInvitations}
        onClose={() => setShowInvitations(false)}
        count={invitations.length}
      >
        <ul className="grid gap-3">
          {invitations.map((invitation) => {
            const isLead = invitation.role === "LEAD";
            const mayAccept =
              role !== undefined && canAcceptInvitation(role, invitation.role);
            const mayDecline = role !== undefined && canDeclineInvitation(role);
            return (
              <li
                key={invitation.id}
                className={cn(
                  "grid gap-3 rounded-sm border bg-card p-4",
                  isLead ? "border-primary/50" : "border-border",
                )}
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                    {isLead && (
                      <CrownIcon
                        className="size-3.5 text-primary"
                        aria-hidden="true"
                      />
                    )}
                    {isLead ? "Invited to lead" : "Invited to take part"} ·{" "}
                    {dateFormat.format(new Date(invitation.invitedAt))}
                  </p>
                  <Link
                    href={`${base}/${invitation.event.id}`}
                    className="mt-1.5 block truncate font-heading text-2xl leading-tight font-extrabold text-foreground uppercase hover:underline"
                  >
                    {invitation.event.title}
                  </Link>
                  {isLead && !mayAccept && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      Only an org admin or lead coordinator can accept
                      leadership.
                    </p>
                  )}
                </div>
                {(mayAccept || mayDecline) && (
                  <div className="flex gap-2">
                    {mayAccept && (
                      <Button
                        className="h-10 rounded-sm px-4"
                        onClick={() => setAccepting(invitation)}
                      >
                        {isLead ? "Accept leadership" : "Accept"}
                      </Button>
                    )}
                    {mayDecline && (
                      <Button
                        variant="ghost"
                        className="h-10 rounded-sm px-4 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setDeclining(invitation)}
                      >
                        Decline
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </InvitationsModal>

      <section aria-labelledby="taking-part-heading" className="grid gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="taking-part-heading" className={sectionHeading}>
            Taking part
          </h2>
          <span className="font-mono text-xs text-muted-foreground">
            {active.length} events
          </span>
        </div>
        {participations.isLoading ? (
          <div
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
            aria-busy="true"
          >
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-60 rounded-sm" />
            ))}
          </div>
        ) : active.length === 0 ? (
          <p className="rounded-sm border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            Your organization isn&apos;t taking part in any event yet.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {active.map((p) => (
              <li key={p.id} className="grid">
                <Link
                  href={`${base}/${p.event.id}`}
                  className="group grid overflow-hidden rounded-sm border border-border bg-card no-underline transition-[border-color,transform] hover:-translate-y-0.5 hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <span className="relative">
                    <EventCover
                      url={p.event.coverUrl}
                      title={p.event.title}
                      className="aspect-[16/8]"
                    />
                    {p.role === "LEAD" && (
                      <span
                        className="absolute top-2.5 right-2.5 grid size-8 place-items-center rounded-full bg-primary text-primary-foreground shadow"
                        title="Your organization leads this event"
                      >
                        <CrownIcon className="size-4" aria-hidden="true" />
                        <span className="sr-only">You lead this event</span>
                      </span>
                    )}
                  </span>
                  <span className="grid gap-2 p-4">
                    <span className="line-clamp-2 font-heading text-2xl leading-none font-extrabold text-foreground uppercase">
                      {p.event.title}
                    </span>
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <StatusLabel status={EVENT_STATUS[p.event.status]} />
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {PARTICIPATION_ROLE_LABEL[p.role]}
                        {p.acceptedAt &&
                          ` · since ${dateFormat.format(new Date(p.acceptedAt))}`}
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AcceptInvitationDialog
        orgId={orgId}
        invitation={accepting}
        onClose={() => setAccepting(null)}
        onSubmit={acceptInvitation}
        onDecline={
          role !== undefined && canDeclineInvitation(role)
            ? setDeclining
            : undefined
        }
      />
      <DeclineInvitationDialog
        invitation={declining}
        pending={decline.isPending}
        onClose={() => setDeclining(null)}
        onConfirm={declineInvitation}
      />
    </div>
  );
}
