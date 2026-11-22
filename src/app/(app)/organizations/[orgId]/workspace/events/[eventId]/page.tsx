import { WorkspaceEventView } from "@/features/event/components/workspace/workspace-event-view";
import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Event · Workspace · Clarix" };

export default function WorkspaceEventPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <WorkspaceEventView />
      </WorkspaceGate>
    </Suspense>
  );
}
