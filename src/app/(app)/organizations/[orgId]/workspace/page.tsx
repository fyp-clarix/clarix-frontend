import { MembersView } from "@/features/organization/components/members/members-view";
import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Members · Workspace · Clarix" };

export default function WorkspaceMembersPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <MembersView />
      </WorkspaceGate>
    </Suspense>
  );
}
