"use client";

import { Button } from "@/components/ui/button";
import { EventDetailView } from "@/features/event/components/detail/event-detail-view";
import { InviteOrganizationDialog } from "@/features/event/components/dialogs/invite-organization-dialog";
import type { EventDetail } from "@/lib/api";
import { CrownIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useInviteLead } from "../../queries";

/** /admin/events/[eventId]: the event, and inviting its lead while it has none and none is waiting. */
export function AdminEventView() {
  const { eventId } = useParams<{ eventId: string }>();
  const inviteLead = useInviteLead();
  const [inviting, setInviting] = useState(false);

  const needsLead = (event: EventDetail) =>
    event.event.status === "AWAITING_LEAD" && !event.participations.some((p) => p.role === "LEAD" && p.status === "PENDING");

  async function invite(organizationId: string) {
    const participation = await inviteLead.mutateAsync({ eventId, organizationId });
    toast.success(`Invited ${participation.organization.name} to lead`);
  }

  return (
    <>
      <EventDetailView
        eventId={eventId}
        backHref="/admin/events"
        backLabel="Events"
        action={(event) =>
          needsLead(event) && (
            <Button className="h-10 rounded-sm px-4" onClick={() => setInviting(true)}>
              <CrownIcon aria-hidden="true" />
              Invite lead
            </Button>
          )
        }
      />
      <InviteOrganizationDialog
        open={inviting}
        title="Invite a lead"
        description="One of its lead coordinators accepts voluntarily, and the event becomes active."
        submitLabel="Invite to lead"
        onClose={() => setInviting(false)}
        onSubmit={invite}
      />
    </>
  );
}
