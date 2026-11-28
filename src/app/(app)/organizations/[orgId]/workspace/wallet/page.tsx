import { WorkspaceGate } from "@/features/organization/components/workspace/workspace-gate";
import { OrganizationWalletView } from "@/features/wallet/components/organization-wallet-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Wallet · Workspace · Clarix" };

export default function WorkspaceWalletPage() {
  return (
    <Suspense>
      <WorkspaceGate>
        <OrganizationWalletView />
      </WorkspaceGate>
    </Suspense>
  );
}
