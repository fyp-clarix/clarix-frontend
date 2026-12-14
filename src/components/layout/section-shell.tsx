"use client";

import { cn } from "@/lib/utils";
import { useRailCollapsed } from "@/hooks/use-rail-collapsed";
import {
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export type ShellSection = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Also shows as active on pages below this one. */
  matchChildren?: boolean;
};

type SectionShellProps = {
  /** Shown above the rail on wider screens. */
  label: ReactNode;
  ariaLabel: string;
  sections: ShellSection[];
  children: ReactNode;
};

/**
 * A section rail beside the content (tabs below md). On wider screens the rail stays put while the page scrolls, and
 * folds to icons. Pages put their access gates inside children.
 */
export function SectionShell({
  label,
  ariaLabel,
  sections,
  children,
}: SectionShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useRailCollapsed();

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col pt-18 md:flex-row print:pt-0">
      <aside
        className={cn(
          "min-w-0 border-b border-border px-5 md:sticky md:top-18 md:flex md:h-[calc(100dvh-4.5rem)] md:shrink-0 md:flex-col md:self-start md:border-r md:border-b-0 md:px-3 md:pt-8 md:pb-4 md:transition-[width] md:duration-200 motion-reduce:transition-none print:hidden",
          collapsed ? "md:w-16" : "md:w-56",
        )}
      >
        <span
          className={cn(
            "block truncate pt-3 pb-1 font-mono text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase md:px-2 md:pt-0 md:pb-3",
            collapsed && "md:hidden",
          )}
        >
          {label}
        </span>
        <nav
          aria-label={ariaLabel}
          className="md:min-h-0 md:flex-1 md:overflow-y-auto"
        >
          <ul className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
            {sections.map(
              ({ href, label: name, icon: Icon, matchChildren }) => {
                const path = href.split("?")[0];
                const active =
                  pathname === path ||
                  Boolean(matchChildren && pathname.startsWith(`${path}/`));
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? name : undefined}
                      className={cn(
                        "flex items-center gap-2.5 border-b-2 border-transparent px-3 py-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:border-b-0 md:border-l-2 md:py-2",
                        collapsed && "md:justify-center md:px-0",
                        active && "border-foreground text-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className={cn(collapsed && "md:sr-only")}>
                        {name}
                      </span>
                    </Link>
                  </li>
                );
              },
            )}
          </ul>
        </nav>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cn(
            "mt-3 hidden items-center gap-2.5 rounded-sm px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring md:flex",
            collapsed && "justify-center px-0",
          )}
        >
          {collapsed ? (
            <PanelLeftOpenIcon className="size-4" aria-hidden="true" />
          ) : (
            <PanelLeftCloseIcon className="size-4" aria-hidden="true" />
          )}
          {!collapsed && "Collapse"}
        </button>
      </aside>

      <main className="min-w-0 flex-1 px-5 pt-8 pb-16 md:px-10">
        {children}
      </main>
    </div>
  );
}
