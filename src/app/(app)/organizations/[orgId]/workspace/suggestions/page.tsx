import { SuggestionsView } from "@/features/agent/components/suggestions/suggestions-view";
import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Suggestions · Workspace · Clarix" };

export default function WorkspaceSuggestionsPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <SuggestionsView />
      </WorkspaceGate>
    </Suspense>
  );
}
