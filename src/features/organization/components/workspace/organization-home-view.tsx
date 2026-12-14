"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { ImageUploadDialog } from "@/components/forms/image-upload-dialog";
import { OrganizationSummary } from "@/features/report/components/organization-summary";
import { OrganizationWalletView } from "@/features/wallet/components/organization-wallet-view";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useViewer } from "../../hooks/use-viewer";
import { useLogoChange } from "../../queries/organization";

/** Workspace → Organization (the org name at the top of the rail): the organization card, then its wallet. */
export function OrganizationHomeView() {
  const { orgId } = useParams<{ orgId: string }>();
  const viewer = useViewer();
  const [editingLogo, setEditingLogo] = useState(false);
  const logo = useLogoChange(orgId);
  const membership =
    viewer.membership?.organizationId === orgId ? viewer.membership : null;
  const role = membership?.role;
  // Only these roles may use the wallet; the backend refuses the rest. Hiding it is convenience only.
  const walletAllowed = role === "ORG_ADMIN" || role === "LEAD_COORDINATOR";

  return (
    <div className="grid gap-6">
      <OrganizationSummary
        orgId={orgId}
        onEditLogo={
          role === "ORG_ADMIN" ? () => setEditingLogo(true) : undefined
        }
      />
      {walletAllowed && (
        <section
          id="wallet"
          aria-label="Organization wallet"
          className="scroll-mt-24 rounded-lg border border-border bg-card p-5 sm:p-7"
        >
          <OrganizationWalletView />
        </section>
      )}
      {membership && (
        <ImageUploadDialog
          open={editingLogo}
          onClose={() => setEditingLogo(false)}
          title="Organization logo"
          description="Public: shown wherever your organization is named. JPEG, PNG or WebP up to 5 MB, cropped to a square."
          frame="square"
          currentUrl={membership.organizationLogoUrl}
          placeholder={
            <EntityAvatar
              id={orgId}
              name={membership.organizationName}
              size={160}
              kind="organization"
            />
          }
          onUpload={(file) =>
            logo.upload.mutateAsync(file).then(() => undefined)
          }
          onRemove={() => logo.remove.mutateAsync()}
        />
      )}
    </div>
  );
}
