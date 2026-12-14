"use client";

import { EventCover } from "@/components/display/event-cover";
import { ImageUploadDialog } from "@/components/forms/image-upload-dialog";
import { EventDetailView } from "@/features/event/components/detail/event-detail-view";
import { InviteOrganizationDialog } from "@/features/event/components/dialogs/invite-organization-dialog";
import { ApiError, type EventDetail } from "@/lib/api";
import { ChartPieIcon, CrownIcon, ImageIcon, StarIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useCoverChange, useInviteLead, useSetFeatured } from "../../queries";

/**
 * /admin/events/[eventId]: the event, its cover picture, featuring it on the home page hero, and inviting its
 * lead while it has none and none is waiting.
 */
export function AdminEventView() {
  const { eventId } = useParams<{ eventId: string }>();
  const inviteLead = useInviteLead();
  const [inviting, setInviting] = useState(false);
  const cover = useCoverChange(eventId);
  const feature = useSetFeatured(eventId);
  // The event whose cover is being changed; it also supplies the current cover.
  const [covering, setCovering] = useState<EventDetail | null>(null);

  const needsLead = (event: EventDetail) =>
    event.event.status === "AWAITING_LEAD" &&
    !event.participations.some(
      (p) => p.role === "LEAD" && p.status === "PENDING",
    );

  // Only an event with its lead that is not closed can be featured; one already featured can always be unfeatured.
  const canFeature = (event: EventDetail) =>
    event.event.featuredAt !== null ||
    (event.event.status !== "AWAITING_LEAD" && event.event.status !== "CLOSED");

  async function toggleFeatured(event: EventDetail) {
    const featured = event.event.featuredAt === null;
    try {
      await feature.mutateAsync(featured);
      toast.success(
        featured ? "Featured on the home page" : "No longer featured",
      );
    } catch (error) {
      // 409: five events are already featured, or the event can't be featured any more.
      toast.error(
        error instanceof ApiError && error.status === 409
          ? error.message
          : "Couldn't change featuring. Try again.",
      );
    }
  }

  async function invite(organizationId: string) {
    const participation = await inviteLead.mutateAsync({
      eventId,
      organizationId,
    });
    toast.success(`Invited ${participation.organization.name} to lead`);
  }

  return (
    <>
      <EventDetailView
        eventId={eventId}
        backHref="/admin/events"
        backLabel="Events"
        actions={(event) => [
          ...(needsLead(event)
            ? [
                {
                  label: "Invite lead",
                  icon: CrownIcon,
                  onClick: () => setInviting(true),
                },
              ]
            : []),
          {
            label: "Cover",
            icon: ImageIcon,
            onClick: () => setCovering(event),
          },
          ...(canFeature(event)
            ? [
                {
                  label:
                    event.event.featuredAt !== null
                      ? "Stop featuring on Home"
                      : "Feature on Home",
                  icon: StarIcon,
                  active: event.event.featuredAt !== null,
                  disabled: feature.isPending,
                  onClick: () => toggleFeatured(event),
                },
              ]
            : []),
          ...(event.event.status !== "AWAITING_LEAD"
            ? [
                {
                  label: "Report",
                  icon: ChartPieIcon,
                  href: `/admin/events/${event.event.id}/report`,
                },
              ]
            : []),
        ]}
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
        onUpload={(file) =>
          cover.upload.mutateAsync(file).then(() => undefined)
        }
        onRemove={() => cover.remove.mutateAsync()}
      />
    </>
  );
}
