"use client";

import { useOrganizationWallet } from "../queries";
import { WalletView } from "./wallet-view";
import { useParams } from "next/navigation";

/**
 * The organization's wallet, a section of the workspace's Organization page. Any active ORG_ADMIN or LEAD_COORDINATOR may
 * see it and withdraw; others get the backend's 403. Payouts go to the organization's bank account entered in Transak.
 */
export function OrganizationWalletView() {
  const { orgId } = useParams<{ orgId: string }>();
  const wallet = useOrganizationWallet(orgId);
  return (
    <WalletView query={wallet} orgId={orgId} errorTitle="No access" embedded />
  );
}
