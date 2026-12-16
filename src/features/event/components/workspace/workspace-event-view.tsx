"use client";

import { useCopilotDialog } from "@/hooks/use-copilot-dialog";
import { usePageContext } from "@/hooks/use-page-context";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/use-auth";
import type {
  ContributeStockBody,
  EventDetail,
  MembershipRole,
} from "@/lib/api";
import {
  ChartPieIcon,
  ExternalLinkIcon,
  HandHeartIcon,
  PackagePlusIcon,
  PlusIcon,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { BriefingCard } from "@/features/agent/components/briefing/briefing-card";
import {
  canAllocate,
  canCommitOwn,
  canInviteParticipants,
  canSeeEventReport,
  leadsEvent,
} from "../../lib/permissions";
import {
  useContributeStock,
  useEventDetail,
  useInviteParticipant,
} from "../../queries";
import { DeclareStockDialog } from "../dialogs/declare-stock-dialog";
import { EventDetailView } from "../detail/event-detail-view";
import { EventDeskTabs } from "./event-desk-tabs";
import { InviteOrganizationDialog } from "../dialogs/invite-organization-dialog";
import { roleAllows } from "@/lib/roles";

// The organization roles that request for their organization (the backend's requester roles).
const REQUESTER_ROLES: readonly MembershipRole[] = [
  "ORG_ADMIN",
  "LEAD_COORDINATOR",
  "COORDINATOR",
];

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
  const contribute = useContributeStock(orgId);
  const [declaring, setDeclaring] = useState(false);
  const [preselectId, setPreselectId] = useState("");
  usePageContext(
    detail.data
      ? {
          entities: [
            { kind: "event", id: eventId, label: detail.data.event.title },
          ],
        }
      : null,
  );
  // The agents' briefing and urgency are for organizations taking part in an event that has started.
  const takesPart =
    !!detail.data &&
    detail.data.event.status !== "AWAITING_LEAD" &&
    detail.data.participations.some(
      (p) => p.organization.id === orgId && p.status === "ACTIVE",
    );

  // 2026-12-14: an organization taking part may declare more stock while the event is active (its admins and lead coordinators).
  const ownParticipation = detail.data?.participations.find(
    (p) => p.organization.id === orgId && p.status === "ACTIVE",
  );
  const canDeclare =
    detail.data?.event.status === "ACTIVE" &&
    !!ownParticipation &&
    roleAllows(role, ["LEAD_COORDINATOR"]);

  // Sirius can open these two when it has something to suggest for them.
  const mayInvite =
    !!detail.data && canInviteParticipants(detail.data, account);
  useCopilotDialog(
    "invite-organization",
    inviting !== null,
    mayInvite
      ? (params) => {
          if (!detail.data) return;
          setPreselectId(
            typeof params.organizationId === "string"
              ? params.organizationId
              : "",
          );
          setInviting(detail.data);
        }
      : undefined,
  );
  useCopilotDialog(
    "declare-stock",
    declaring,
    canDeclare ? () => setDeclaring(true) : undefined,
  );

  async function declareStock(body: ContributeStockBody) {
    if (!ownParticipation) return;
    await contribute.mutateAsync({
      participationId: ownParticipation.id,
      body,
    });
    toast.success(
      `Declared ${body.contributions.length === 1 ? "1 row" : `${body.contributions.length} rows`} of stock`,
    );
  }

  // Already invited or taking part can't be invited again; declined ones can.
  const excludeIds =
    inviting?.participations
      .filter((p) => p.status === "PENDING" || p.status === "ACTIVE")
      .map((p) => p.organization.id) ?? [];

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
        organizationsInHeader
        actions={(event) => {
          const takingPart = event.participations.some(
            (p) => p.organization.id === orgId && p.status === "ACTIVE",
          );
          const canRequest =
            event.event.status === "ACTIVE" &&
            takingPart &&
            role !== undefined &&
            REQUESTER_ROLES.includes(role);
          return [
            ...(canInviteParticipants(event, account)
              ? [
                  {
                    label: "Invite organization",
                    icon: PlusIcon,
                    onClick: () => {
                      setPreselectId("");
                      setInviting(event);
                    },
                  },
                ]
              : []),
            ...(canRequest
              ? [
                  {
                    label: "New request",
                    icon: HandHeartIcon,
                    href: `/events/${event.event.id}/requests/new?from=workspace`,
                  },
                ]
              : []),
            ...(canSeeEventReport(event, account)
              ? [
                  {
                    label: "Report",
                    icon: ChartPieIcon,
                    href: `/organizations/${orgId}/workspace/events/${event.event.id}/report`,
                  },
                ]
              : []),
            ...(event.event.status !== "AWAITING_LEAD"
              ? [
                  {
                    label: "Public page",
                    icon: ExternalLinkIcon,
                    href: `/events/${event.event.id}`,
                  },
                ]
              : []),
          ];
        }}
        stockAction={
          canDeclare && (
            <Button
              variant="outline"
              size="sm"
              className="rounded-sm"
              onClick={() => setDeclaring(true)}
            >
              <PackagePlusIcon aria-hidden="true" />
              Declare stock
            </Button>
          )
        }
        // The AI briefing is the header's one visible button.
        besideDescription={
          takesPart ? <BriefingCard eventId={eventId} /> : null
        }
        // The desk, in the order the work happens: what's needed, who sends what, then the missions on the way.
        afterHeader={
          detail.data && takesPart ? (
            <EventDeskTabs
              orgId={orgId}
              eventId={eventId}
              detail={detail.data}
              isLead={leadsEvent(detail.data, orgId)}
              canAllocate={canAllocate(detail.data, account)}
              canCommitOwn={canCommitOwn(detail.data, account, orgId)}
              canDecide={roleAllows(role, ["LEAD_COORDINATOR", "COORDINATOR"])}
              showSuggestions={
                leadsEvent(detail.data, orgId) &&
                roleAllows(role, ["LEAD_COORDINATOR"])
              }
            />
          ) : null
        }
      />
      <DeclareStockDialog
        orgId={orgId}
        open={declaring}
        eventTitle={detail.data?.event.title ?? "this event"}
        onClose={() => setDeclaring(false)}
        onSubmit={declareStock}
      />
      <InviteOrganizationDialog
        open={inviting !== null}
        title="Invite an organization"
        description="It can accept and declare its own stock, or decline. As the event's lead, only you can invite."
        submitLabel="Send invitation"
        excludeIds={excludeIds}
        preselectId={preselectId}
        onClose={() => setInviting(null)}
        onSubmit={inviteOrganization}
      />
    </>
  );
}
