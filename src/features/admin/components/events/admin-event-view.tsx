"use client";

import { EventCover } from "@/components/display/event-cover";
import { ImageUploadDialog } from "@/components/forms/image-upload-dialog";
import { Button } from "@/components/ui/button";
import { EventDetailView } from "@/features/event/components/detail/event-detail-view";
import { InviteOrganizationDialog } from "@/features/event/components/dialogs/invite-organization-dialog";
import type { EventDetail } from "@/lib/api";
import { CrownIcon, ImageIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useCoverChange, useInviteLead } from "../../queries";

/** /admin/events/[eventId]: the event, its cover picture, and inviting its lead while it has none and none is waiting. */
export function AdminEventView() {
  const { eventId } = useParams<{ eventId: string }>();
  const inviteLead = useInviteLead();
  const [inviting, setInviting] = useState(false);
  const cover = useCoverChange(eventId);
  // The event whose cover is being changed; it also supplies the current cover.
  const [covering, setCovering] = useState<EventDetail | null>(null);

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
        action={(event) => (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="h-10 rounded-sm px-4" onClick={() => setCovering(event)}>
              <ImageIcon aria-hidden="true" />
              Cover
            </Button>
            {needsLead(event) && (
              <Button className="h-10 rounded-sm px-4" onClick={() => setInviting(true)}>
                <CrownIcon aria-hidden="true" />
                Invite lead
              </Button>
            )}
          </div>
        )}
      />
      <InviteOrganizationDialog
        open={inviting}
        title="Invite a lead"
        description="One of its lead coordinators accepts voluntarily, and the event becomes active."
        submitLabel="Invite to lead"
        onClose={() => setInviting(false)}
        onSubmit={invite}
      />
      <ImageUploadDialog
        open={covering !== null}
        onClose={() => setCovering(null)}
        title="Event cover"
        description="Public: the banner on the event's pages. JPEG, PNG or WebP up to 5 MB, cropped to 16:9. Avoid photos of real people or real disasters."
        frame="wide"
        currentUrl={covering?.event.coverUrl ?? null}
        placeholder={<EventCover title="" className="size-full" />}
        onUpload={(file) => cover.upload.mutateAsync(file).then(() => undefined)}
        onRemove={() => cover.remove.mutateAsync()}
      />
    </>
  );
}
