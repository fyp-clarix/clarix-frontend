"use client";

import { Button, buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/use-auth";
import type { EventDetail, MembershipRole } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ChartPieIcon, ExternalLinkIcon, HandHeartIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AllocationSection } from "@/features/mission/components/allocation/allocation-section";
import { BriefingCard } from "@/features/agent/components/briefing/briefing-card";
import { EventUrgencySection } from "@/features/agent/components/urgency/event-urgency-section";
import { canAllocate, canInviteParticipants, canSeeEventReport, leadsEvent } from "../../lib/permissions";
import { useEventDetail, useInviteParticipant } from "../../queries";
import { EventDetailView } from "../detail/event-detail-view";
import { InviteOrganizationDialog } from "../dialogs/invite-organization-dialog";

// The organization roles that request for their organization (the backend's requester roles).
const REQUESTER_ROLES: readonly MembershipRole[] = ["ORG_ADMIN", "LEAD_COORDINATOR", "COORDINATOR"];

/**
 * Workspace → Events → one event. The lead organization's lead coordinators can invite other organizations from here, and a
 * requester role of an organization taking part can request for it. Convenience only; the backend decides.
 */
export function WorkspaceEventView() {
  const { orgId, eventId } = useParams<{ orgId: string; eventId: string }>();
  const { account } = useAuth();
  const role = account?.membership?.role;
  const invite = useInviteParticipant(eventId);
  // Same cache entry EventDetailView reads, so this costs no second request.
  const detail = useEventDetail(eventId);
  const [inviting, setInviting] = useState<EventDetail | null>(null);
  // The agents' briefing and urgency are for organizations taking part in an event that has started.
  const takesPart =
    !!detail.data &&
    detail.data.event.status !== "AWAITING_LEAD" &&
    detail.data.participations.some((p) => p.organization.id === orgId && p.status === "ACTIVE");

  // Already invited or taking part can't be invited again; declined ones can.
  const excludeIds = inviting?.participations.filter((p) => p.status === "PENDING" || p.status === "ACTIVE").map((p) => p.organization.id) ?? [];

  async function inviteOrganization(organizationId: string) {
    const participation = await invite.mutateAsync({ organizationId });
    toast.success(`Invited ${participation.organization.name}`);
  }

  return (
    <>
      <EventDetailView
        eventId={eventId}
        backHref={`/organizations/${orgId}/workspace/events`}
        backLabel="Events"
        action={(event) => {
          const isPublic = event.event.status !== "AWAITING_LEAD";
          const takingPart = event.participations.some((p) => p.organization.id === orgId && p.status === "ACTIVE");
          const canRequest = event.event.status === "ACTIVE" && takingPart && role !== undefined && REQUESTER_ROLES.includes(role);
          return (
            <div className="flex flex-wrap gap-2">
              {isPublic && (
                <Link href={`/events/${event.event.id}`} className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-sm px-4")}>
                  <ExternalLinkIcon aria-hidden="true" />
                  Public page
                </Link>
              )}
              {canRequest && (
                <Link href={`/events/${event.event.id}/requests/new?from=workspace`} className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-sm px-4")}>
                  <HandHeartIcon aria-hidden="true" />
                  New request
                </Link>
              )}
              {canSeeEventReport(event, account) && (
                <Link href={`/organizations/${orgId}/workspace/events/${event.event.id}/report`} className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-sm px-4")}>
                  <ChartPieIcon aria-hidden="true" />
                  Report
                </Link>
              )}
              {canInviteParticipants(event, account) && (
                <Button className="h-10 rounded-sm px-4" onClick={() => setInviting(event)}>
                  <PlusIcon aria-hidden="true" />
                  Invite organization
                </Button>
              )}
            </div>
          );
        }}
        // The AI briefing button sits on the description's row; for the lead, Allocation comes before the declared stock.
        besideDescription={takesPart ? <BriefingCard eventId={eventId} /> : null}
        afterHeader={
          detail.data && takesPart && leadsEvent(detail.data, orgId) ? (
            <AllocationSection orgId={orgId} eventId={eventId} canAllocate={canAllocate(detail.data, account)} canDecide={role === "LEAD_COORDINATOR" || role === "COORDINATOR"} />
          ) : null
        }
        beforeOrganizations={
          detail.data && takesPart ? (
            <EventUrgencySection
              eventId={eventId}
              orgId={orgId}
              canOverride={canAllocate(detail.data, account)}
              showSuggestions={leadsEvent(detail.data, orgId) && role === "LEAD_COORDINATOR"}
            />
          ) : null
        }
      />
      <InviteOrganizationDialog
        open={inviting !== null}
        title="Invite an organization"
        description="It can accept and declare its own stock, or decline. As the event's lead, only you can invite."
        submitLabel="Send invitation"
        excludeIds={excludeIds}
        onClose={() => setInviting(null)}
        onSubmit={inviteOrganization}
      />
    </>
  );
}
