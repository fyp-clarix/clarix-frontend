"use client";

import { cn } from "@/lib/utils";
import { UsersIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Later slices add their sections here.
const SECTIONS: { href: string; label: string; icon: LucideIcon }[] = [{ href: "/admin", label: "Accounts", icon: UsersIcon }];

/** Administrator layout: a section rail beside the content (tabs below md). Pages wrap their content in AdminGate. */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col pt-18 md:flex-row">
      <aside className="border-b border-border px-5 md:w-56 md:shrink-0 md:border-r md:border-b-0 md:px-0 md:pt-8 md:pr-5 md:pl-5">
        <span className="hidden font-mono text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase md:block md:px-3 md:pb-3">
          Admin
        </span>
        <nav aria-label="Admin sections">
          <ul className="flex gap-1 md:flex-col">
            {SECTIONS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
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
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <main className="min-w-0 flex-1 px-5 pt-8 pb-16 md:px-10">
        {children}
      </main>
    </div>
  );
}
