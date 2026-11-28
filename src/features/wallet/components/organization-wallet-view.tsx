"use client";

import { useOrganizationWallet } from "../queries";
import { WalletView } from "./wallet-view";
import { useParams } from "next/navigation";

/**
 * Workspace → Wallet: the organization's wallet. Any active ORG_ADMIN or LEAD_COORDINATOR may see it and withdraw; others
 * get the backend's 403, shown in place of the wallet. Payouts go to the organization's bank account entered in Transak.
 */
export function OrganizationWalletView() {
  const { orgId } = useParams<{ orgId: string }>();
  const wallet = useOrganizationWallet(orgId);
  return <WalletView query={wallet} orgId={orgId} errorTitle="No access" />;
}
