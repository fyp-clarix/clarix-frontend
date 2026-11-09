import { InventoryView } from "@/features/organization/components/inventory/overview/inventory-view";
import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Inventory · Workspace · Clarix" };

export default function WorkspaceInventoryPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <InventoryView />
      </WorkspaceGate>
    </Suspense>
  );
}
