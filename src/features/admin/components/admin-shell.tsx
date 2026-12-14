"use client";

import {
  SectionShell,
  type ShellSection,
} from "@/components/layout/section-shell";
import {
  Building2Icon,
  CalendarRangeIcon,
  HandHeartIcon,
  LayoutDashboardIcon,
  UsersIcon,
} from "lucide-react";
import type { ReactNode } from "react";

// Later slices add their sections here.
const SECTIONS: ShellSection[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/admin/accounts", label: "Accounts", icon: UsersIcon },
  { href: "/admin/organizations", label: "Organizations", icon: Building2Icon },
  {
    href: "/admin/events",
    label: "Events",
    icon: CalendarRangeIcon,
    matchChildren: true,
  },
  { href: "/admin/appeals", label: "Appeals", icon: HandHeartIcon },
];

/** Administrator layout. Pages wrap their content in AdminGate. */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <SectionShell label="Admin" ariaLabel="Admin sections" sections={SECTIONS}>
      {children}
    </SectionShell>
  );
}
