"use client";

import { SectionShell, type ShellSection } from "@/components/layout/section-shell";
import { BoxesIcon, UsersIcon } from "lucide-react";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { useMockPreview, useViewer } from "../../mock/use-mock-preview";

/** Organization workspace layout. Pages wrap their content in WorkspaceGate. */
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { orgId } = useParams<{ orgId: string }>();
  const viewer = useViewer(orgId);
  // TODO(backend): remove the preview suffix along with use-mock-preview.ts.
  const { as } = useMockPreview();
  const suffix = as ? `?as=${as}` : "";
  const base = `/organizations/${orgId}/workspace`;
  const sections: ShellSection[] = [
    { href: `${base}${suffix}`, label: "Members", icon: UsersIcon },
    { href: `${base}/inventory${suffix}`, label: "Inventory", icon: BoxesIcon, matchChildren: true },
  ];

  return (
    <SectionShell label={viewer.membership?.organizationName ?? "Workspace"} ariaLabel="Workspace sections" sections={sections}>
      {children}
    </SectionShell>
  );
}
