"use client";

import { loginPath } from "@/lib/api";
import { BackLink } from "@/components/layout/back-link";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useHydrated } from "@/hooks/use-hydrated";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

/** Shows children to a SYSTEM_ADMIN only. Convenience: the backend enforces the role on every admin call. */
export function AdminGate({ children }: { children: ReactNode }) {
  const { account, isLoading: sessionLoading } = useAuth();
  const isLoading = useHydrated() ? sessionLoading : true;
  const router = useRouter();
  const pathname = usePathname();

  // The proxy only checks that a session cookie exists; an expired one lands here signed out
  useEffect(() => {
    if (!isLoading && !account) router.replace(loginPath(pathname));
  }, [account, isLoading, pathname, router]);

  if (isLoading || !account) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-12 w-56" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (account.platformRole !== "SYSTEM_ADMIN") {
    return (
      <div className="max-w-md pt-10">
        <BackLink className="mb-6 -ml-0.5" />
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">
          No access
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          This page is for system administrators.
        </p>
      </div>
    );
  }

  return children;
}
