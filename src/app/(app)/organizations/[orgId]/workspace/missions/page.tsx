import { MissionsWorkspaceView } from "@/features/mission/components/decisions/missions-workspace-view";
import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Missions · Workspace · Clarix" };

export default function WorkspaceMissionsPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <MissionsWorkspaceView />
      </WorkspaceGate>
    </Suspense>
  );
}
