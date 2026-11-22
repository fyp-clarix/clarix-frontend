"use client";

import { SectionShell, type ShellSection } from "@/components/layout/section-shell";
import { BoxesIcon, CalendarRangeIcon, HandHeartIcon, UsersIcon } from "lucide-react";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { useViewer } from "../../hooks/use-viewer";

/** Organization workspace layout. Pages wrap their content in WorkspaceGate. */
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { orgId } = useParams<{ orgId: string }>();
  const viewer = useViewer();
  const base = `/organizations/${orgId}/workspace`;
  const sections: ShellSection[] = [
    { href: base, label: "Members", icon: UsersIcon },
    { href: `${base}/inventory`, label: "Inventory", icon: BoxesIcon, matchChildren: true },
    { href: `${base}/events`, label: "Events", icon: CalendarRangeIcon, matchChildren: true },
    { href: `${base}/requests`, label: "Requests", icon: HandHeartIcon },
  ];

  return (
    <SectionShell label={viewer.membership?.organizationName ?? "Workspace"} ariaLabel="Workspace sections" sections={sections}>
      {children}
    </SectionShell>
  );
}
