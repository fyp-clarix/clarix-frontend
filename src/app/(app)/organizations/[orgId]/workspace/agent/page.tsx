import { AgentView } from "@/features/agent/components/agent/agent-view";
import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Agent · Workspace · Clarix" };

export default function WorkspaceAgentPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <AgentView />
      </WorkspaceGate>
    </Suspense>
  );
}
