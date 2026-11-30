import { OrganizationHomeView } from "@/features/organization/components/workspace/organization-home-view";
import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Organization · Workspace · Clarix" };

export default function WorkspaceOrganizationPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <OrganizationHomeView />
      </WorkspaceGate>
    </Suspense>
  );
}
