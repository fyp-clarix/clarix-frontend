import { EventsView } from "@/features/event/components/workspace/events-view";
import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Events · Workspace · Clarix" };

export default function WorkspaceEventsPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <EventsView />
      </WorkspaceGate>
    </Suspense>
  );
}
