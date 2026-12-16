"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import {
  SectionShell,
  type ShellSection,
} from "@/components/layout/section-shell";
import { cn } from "@/lib/utils";
import {
  BoxesIcon,
  CalendarRangeIcon,
  ChartPieIcon,
  HandHeartIcon,
  LayoutDashboardIcon,
  RouteIcon,
  SparklesIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useViewer } from "../../hooks/use-viewer";
import { roleAllows } from "@/lib/roles";

/** Organization workspace layout. Pages wrap their content in WorkspaceGate. */
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { orgId } = useParams<{ orgId: string }>();
  const viewer = useViewer();
  const pathname = usePathname();
  const base = `/organizations/${orgId}/workspace`;
  const sections: ShellSection[] = [
    { href: base, label: "Dashboard", icon: LayoutDashboardIcon },
    { href: `${base}/members`, label: "Members", icon: UsersIcon },
    {
      href: `${base}/inventory`,
      label: "Inventory",
      icon: BoxesIcon,
      matchChildren: true,
    },
    {
      href: `${base}/events`,
      label: "Events",
      icon: CalendarRangeIcon,
      matchChildren: true,
    },
    { href: `${base}/requests`, label: "Requests", icon: HandHeartIcon },
    { href: `${base}/missions`, label: "Missions", icon: RouteIcon },
    // Agent: what Sirius suggests (reviewed by lead coordinators: stock, shortages, flags; and coordinators:
    // volunteers; the org admin may do both) and the history of what it did after an approval (2026-12-16).
    ...(roleAllows(viewer.membership?.role, ["LEAD_COORDINATOR", "COORDINATOR"])
      ? [
          {
            href: `${base}/agent`,
            label: "Agent",
            icon: SparklesIcon,
          },
        ]
      : []),
    { href: `${base}/reports`, label: "Reports", icon: ChartPieIcon },
  ];

  return (
    <SectionShell
      label={
        viewer.membership ? (
          // The organization page: its card and, for admins and lead coordinators, its wallet.
          <Link
            href={`${base}/organization`}
            aria-current={
              pathname === `${base}/organization` ? "page" : undefined
            }
            className={cn(
              "-mx-1 flex items-center gap-2 rounded-sm px-1 py-1 text-foreground no-underline transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring",
              pathname === `${base}/organization` && "bg-secondary",
            )}
          >
            <EntityAvatar
              url={viewer.membership.organizationLogoUrl}
              id={viewer.membership.organizationId}
              name={viewer.membership.organizationName}
              size={22}
              kind="organization"
            />
            <span className="truncate">
              {viewer.membership.organizationName}
            </span>
          </Link>
        ) : (
          "Workspace"
        )
      }
      ariaLabel="Workspace sections"
      sections={sections}
    >
      {children}
    </SectionShell>
  );
}
