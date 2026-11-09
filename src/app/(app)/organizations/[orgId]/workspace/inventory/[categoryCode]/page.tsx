import { InventoryCategoryView } from "@/features/organization/components/inventory/category/inventory-category-view";
import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Category · Inventory · Clarix" };

export default function WorkspaceInventoryCategoryPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <InventoryCategoryView />
      </WorkspaceGate>
    </Suspense>
  );
}
