import { DashboardView } from "@/features/organization/components/dashboard/dashboard-view";
import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Dashboard · Workspace · Clarix" };

export default function WorkspaceDashboardPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <DashboardView />
      </WorkspaceGate>
    </Suspense>
  );
}
