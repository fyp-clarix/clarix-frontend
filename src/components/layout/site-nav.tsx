"use client";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ProfileMenu } from "@/features/auth/components/profile-menu";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { homeFor } from "@/features/auth/hooks/use-signed-in-redirect";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Sign-in and registration pages are already the destination of the nav's link
const AUTH_PATHS = new Set(["/login", "/register"]);

const navLink =
  "border-b border-transparent px-0.5 py-2 font-mono text-xs font-semibold tracking-[0.06em] whitespace-nowrap text-muted-foreground sm:tracking-[0.14em] uppercase no-underline transition-colors hover:border-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring";

/** Fixed top bar on every page: the CLARIX wordmark, then Sign in or the profile menu. Pages offset their content by its height (h-18). */
export function SiteNav() {
  const { account, isLoading: sessionLoading } = useAuth();
  const isLoading = useHydrated() ? sessionLoading : true;
  const pathname = usePathname(); // the landing page is always dark, so its nav is too

  return (
    <nav aria-label="Main" className={cn("fixed inset-x-0 top-0 z-60 bg-linear-to-b from-background to-transparent pt-[env(safe-area-inset-top,0px)]", pathname === "/" && "dark")}>
      <div className="mx-auto flex h-18 max-w-7xl items-center gap-2 sm:gap-3 pr-[max(20px,env(safe-area-inset-right,0px))] pl-[max(20px,env(safe-area-inset-left,0px))]">
        <Link
          href={account ? homeFor(account) : "/"}
          aria-label="Clarix home"
          className="mr-auto font-stencil text-[26px] leading-none font-extrabold tracking-[0.08em] text-foreground no-underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
        >
          CLARIX
        </Link>
        <Link href="/events" className={navLink}>
          Events
        </Link>
        <Link href="/organizations" className={navLink}>
          Organizations
        </Link>
        {pathname !== "/" && <ThemeToggle />}
        {isLoading ? (
          <span className="size-9" aria-hidden="true" />
        ) : account ? (
          <ProfileMenu />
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
