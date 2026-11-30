"use client";

import { useParams } from "next/navigation";
import { EventReportView } from "./event-report-view";

/** R1 inside the workspace (the lead organization) or the admin console. */
export function WorkspaceEventReport() {
  const { orgId, eventId } = useParams<{ orgId: string; eventId: string }>();
  return (
    <EventReportView
      orgId={orgId}
      eventId={eventId}
      back={{
        href: `/organizations/${orgId}/workspace/events/${eventId}`,
        label: "Event",
      }}
    />
  );
}

export function AdminEventReport() {
  const { eventId } = useParams<{ eventId: string }>();
  return (
    <EventReportView
      orgId={null}
      eventId={eventId}
      back={{ href: `/admin/events/${eventId}`, label: "Event" }}
    />
  );
}
