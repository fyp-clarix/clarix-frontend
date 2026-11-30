"use client";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ProfileMenu } from "@/features/auth/components/profile-menu";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { homeFor } from "@/features/auth/hooks/use-signed-in-redirect";
import { NotificationBell } from "@/features/notification/components/notification-bell";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";
import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// The public pages, as links on wider screens and in a menu on phones.
const PAGES = [
  { href: "/events", label: "Events" },
  { href: "/appeals", label: "Appeals" },
  { href: "/organizations", label: "Organizations" },
  { href: "/transparency", label: "Transparency" },
];

// Sign-in and registration pages are already the destination of the nav's link
const AUTH_PATHS = new Set(["/login", "/register"]);

const navLink =
  "border-b border-transparent px-0.5 py-2 font-mono text-xs font-semibold tracking-[0.06em] whitespace-nowrap text-muted-foreground sm:tracking-[0.14em] uppercase no-underline transition-colors hover:border-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring";

/** Fixed top bar on every page: the CLARIX wordmark, then Sign in or the profile menu. Pages offset their content by its height (h-18). */
export function SiteNav() {
  const { account, isLoading: sessionLoading } = useAuth();
  const isLoading = useHydrated() ? sessionLoading : true;
  const pathname = usePathname(); // the landing page is always dark, so its nav is too
  // Home first: the signed-in home (or the admin console), or the landing page when signed out.
  const pages = [{ href: account ? homeFor(account) : "/", label: "Home" }, ...PAGES];

  return (
    <nav aria-label="Main" className={cn("fixed inset-x-0 top-0 z-60 print:hidden bg-linear-to-b from-background to-transparent pt-[env(safe-area-inset-top,0px)]", pathname === "/" && "dark")}>
      <div className="mx-auto flex h-18 max-w-7xl items-center gap-2 sm:gap-3 pr-[max(20px,env(safe-area-inset-right,0px))] pl-[max(20px,env(safe-area-inset-left,0px))]">
        <Link
          href={account ? homeFor(account) : "/"}
          aria-label="Clarix home"
          className="mr-auto font-stencil text-[26px] leading-none font-extrabold tracking-[0.08em] text-foreground no-underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
        >
          CLARIX
        </Link>
        {pages.map((page) => (
          <Link key={page.href} href={page.href} className={cn(navLink, "max-lg:hidden")}>
            {page.label}
          </Link>
        ))}
        <DropdownMenu>
          <DropdownMenuTrigger aria-label="Pages" className="grid size-9 place-items-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:hidden">
            <MenuIcon className="size-5" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            {pages.map((page) => (
              <DropdownMenuItem key={page.href} render={<Link href={page.href} />}>
                {page.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {pathname !== "/" && <ThemeToggle />}
        {isLoading ? (
          <span className="w-20 h-9" aria-hidden="true" />
        ) : account ? (
          <>
            <NotificationBell />
            <ProfileMenu />
          </>
        ) : (
          !AUTH_PATHS.has(pathname) && (
            <Link
              href="/login"
              className={navLink}
            >
              Sign in
            </Link>
          )
        )}
      </div>
    </nav>
  );
}
