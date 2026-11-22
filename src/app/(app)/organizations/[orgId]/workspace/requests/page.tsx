import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import { OrganizationRequestsView } from "@/features/request/components/workspace/organization-requests-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Requests · Workspace · Clarix" };

export default function WorkspaceRequestsPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <OrganizationRequestsView />
      </WorkspaceGate>
    </Suspense>
  );
}
