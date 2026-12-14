"use client";

import { loginPath } from "@/lib/api";
import { BackLink } from "@/components/layout/back-link";
import { Skeleton } from "@/components/ui/skeleton";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useViewer } from "../../hooks/use-viewer";

/** Shows children to an active member of the organization in the URL. Convenience: the backend answers 403 otherwise. */
export function WorkspaceGate({ children }: { children: ReactNode }) {
  const { orgId } = useParams<{ orgId: string }>();
  const viewer = useViewer();
  const router = useRouter();
  const pathname = usePathname();

  // The proxy only checks that a session cookie exists; an expired one lands here signed out
  useEffect(() => {
    if (!viewer.isLoading && !viewer.signedIn)
      router.replace(loginPath(pathname));
  }, [viewer.isLoading, viewer.signedIn, pathname, router]);

  if (viewer.isLoading || !viewer.signedIn) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-12 w-56" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (viewer.membership?.organizationId !== orgId) {
    return (
      <div className="max-w-md pt-10">
        <BackLink fallback="/organizations" className="mb-6 -ml-0.5" />
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">
          No access
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          This workspace is for members of the organization.
        </p>
      </div>
    );
  }

  return children;
}
