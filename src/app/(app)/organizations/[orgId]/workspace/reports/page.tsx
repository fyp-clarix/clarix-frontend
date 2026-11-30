import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import { WorkspaceReportsView } from "@/features/report/components/workspace-reports-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Reports · Workspace · Clarix" };

export default function WorkspaceReportsPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <WorkspaceReportsView />
      </WorkspaceGate>
    </Suspense>
  );
}
