"use client";

import { ProfileMenu } from "@/features/auth/components/profile-menu";
import { useAuth } from "@/features/auth/use-auth";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Sign-in and registration pages are already the destination of the nav's link
const AUTH_PATHS = new Set(["/login", "/register"]);

/** Fixed top bar on every page: the CLARIX wordmark, then Sign in or the profile menu. Pages offset their content by its height (h-18). */
export function SiteNav() {
  const { account, isLoading } = useAuth();
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="fixed inset-x-0 top-0 z-60 bg-linear-to-b from-background to-transparent pt-[env(safe-area-inset-top,0px)]">
      <div className="mx-auto flex h-18 max-w-7xl items-center gap-3 pr-[max(20px,env(safe-area-inset-right,0px))] pl-[max(20px,env(safe-area-inset-left,0px))]">
        <Link
          href="/"
          aria-label="Clarix home"
          className="mr-auto font-stencil text-[26px] leading-none font-extrabold tracking-[0.08em] text-foreground no-underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
        >
          CLARIX
        </Link>
        {isLoading ? (
          <span className="size-9" aria-hidden="true" />
        ) : account ? (
          <ProfileMenu />
        ) : (
          !AUTH_PATHS.has(pathname) && (
            <Link
              href="/login"
              className="border-b border-transparent px-0.5 py-2 font-mono text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase no-underline transition-colors hover:border-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
            >
              Sign in
            </Link>
          )
        )}
      </div>
    </nav>
  );
}
