import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import { WorkspaceEventReport } from "@/features/report/components/event-report-page";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Event report · Workspace · Clarix" };

export default function WorkspaceEventReportPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <WorkspaceEventReport />
      </WorkspaceGate>
    </Suspense>
  );
}
