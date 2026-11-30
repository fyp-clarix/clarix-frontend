"use client";

import { OrganizationSummary } from "@/features/report/components/organization-summary";
import { OrganizationWalletView } from "@/features/wallet/components/organization-wallet-view";
import { useParams } from "next/navigation";
import { useViewer } from "../../hooks/use-viewer";

/** Workspace → Organization (the org name at the top of the rail): the organization card, then its wallet. */
export function OrganizationHomeView() {
  const { orgId } = useParams<{ orgId: string }>();
  const viewer = useViewer();
  const role = viewer.membership?.organizationId === orgId ? viewer.membership.role : undefined;
  // Only these roles may use the wallet; the backend refuses the rest. Hiding it is convenience only.
  const walletAllowed = role === "ORG_ADMIN" || role === "LEAD_COORDINATOR";

  return (
    <div className="grid gap-6">
      <OrganizationSummary orgId={orgId} />
      {walletAllowed && (
        <section id="wallet" aria-label="Organization wallet" className="scroll-mt-24 rounded-lg border border-border bg-card p-5 sm:p-7">
          <OrganizationWalletView />
        </section>
      )}
    </div>
  );
}
