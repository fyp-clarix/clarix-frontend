import { WorkspaceShell } from "@/features/organization/components/workspace/workspace-shell";
import { Suspense } from "react";

export default function WorkspaceLayout({ children }: LayoutProps<"/organizations/[orgId]/workspace">) {
  return (
    // WorkspaceShell reads orgId, which is only known at request time
    <Suspense>
      <WorkspaceShell>{children}</WorkspaceShell>
    </Suspense>
  );
}
