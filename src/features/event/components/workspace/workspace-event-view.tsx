"use client";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/use-auth";
import type { EventDetail } from "@/lib/api";
import { PlusIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { canInviteParticipants } from "../../lib/permissions";
import { useInviteParticipant } from "../../queries";
import { EventDetailView } from "../detail/event-detail-view";
import { InviteOrganizationDialog } from "../dialogs/invite-organization-dialog";

/** Workspace → Events → one event. Its named lead can invite other organizations from here. */
export function WorkspaceEventView() {
  const { orgId, eventId } = useParams<{ orgId: string; eventId: string }>();
  const accountId = useAuth().account?.id ?? null;
  const invite = useInviteParticipant(eventId);
  const [inviting, setInviting] = useState<EventDetail | null>(null);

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
        action={(event) =>
          canInviteParticipants(event, accountId) && (
            <Button className="h-10 rounded-sm px-4" onClick={() => setInviting(event)}>
              <PlusIcon aria-hidden="true" />
              Invite organization
            </Button>
          )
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
