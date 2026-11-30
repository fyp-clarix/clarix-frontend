"use client";

import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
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

/** A section rail beside the content (tabs below md). Pages put their access gates inside children. */
export function SectionShell({ label, ariaLabel, sections, children }: SectionShellProps) {
  const pathname = usePathname();

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col pt-18 md:flex-row print:pt-0">
      <aside className="min-w-0 print:hidden border-b border-border px-5 md:w-56 md:shrink-0 md:border-r md:border-b-0 md:px-0 md:pt-8 md:pr-5 md:pl-5">
        <span className="block truncate pt-3 pb-1 font-mono text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase md:px-3 md:pt-0 md:pb-3">
          {label}
        </span>
        <nav aria-label={ariaLabel}>
          <ul className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
            {sections.map(({ href, label: name, icon: Icon, matchChildren }) => {
              const path = href.split("?")[0];
              const active = pathname === path || Boolean(matchChildren && pathname.startsWith(`${path}/`));
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 border-b-2 border-transparent px-3 py-3 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:border-b-0 md:border-l-2 md:py-2",
                      active && "border-foreground text-foreground",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    {name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <main className="min-w-0 flex-1 px-5 pt-8 pb-16 md:px-10">{children}</main>
    </div>
  );
}
