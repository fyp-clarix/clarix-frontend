import { redirect } from "next/navigation";

// The organization wallet moved to the Organization page (2026-12-01).
export default async function WorkspaceWalletPage({ params }: PageProps<"/organizations/[orgId]/workspace/wallet">) {
  const { orgId } = await params;
  redirect(`/organizations/${orgId}/workspace/organization#wallet`);
}
