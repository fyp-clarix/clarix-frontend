"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { SectionShell, type ShellSection } from "@/components/layout/section-shell";
import { BoxesIcon, CalendarRangeIcon, HandHeartIcon, RouteIcon, UsersIcon, WalletIcon } from "lucide-react";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { useViewer } from "../../hooks/use-viewer";

/** Organization workspace layout. Pages wrap their content in WorkspaceGate. */
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { orgId } = useParams<{ orgId: string }>();
  const viewer = useViewer();
  const base = `/organizations/${orgId}/workspace`;
  const role = viewer.membership?.organizationId === orgId ? viewer.membership.role : undefined;
  const sections: ShellSection[] = [
    { href: base, label: "Members", icon: UsersIcon },
    { href: `${base}/inventory`, label: "Inventory", icon: BoxesIcon, matchChildren: true },
    { href: `${base}/events`, label: "Events", icon: CalendarRangeIcon, matchChildren: true },
    { href: `${base}/requests`, label: "Requests", icon: HandHeartIcon },
    { href: `${base}/missions`, label: "Missions", icon: RouteIcon },
    // Only these roles may use the organization wallet; others get the backend's 403. Hiding it is convenience only.
    ...(role === "ORG_ADMIN" || role === "LEAD_COORDINATOR" ? [{ href: `${base}/wallet`, label: "Wallet", icon: WalletIcon }] : []),
  ];

  return (
    <SectionShell
      label={
        viewer.membership ? (
          <span className="flex items-center gap-2">
            <EntityAvatar url={viewer.membership.organizationLogoUrl} id={viewer.membership.organizationId} name={viewer.membership.organizationName} size={22} kind="organization" />
            <span className="truncate">{viewer.membership.organizationName}</span>
          </span>
        ) : (
          "Workspace"
        )
      } ariaLabel="Workspace sections" sections={sections}>
      {children}
    </SectionShell>
  );
}
