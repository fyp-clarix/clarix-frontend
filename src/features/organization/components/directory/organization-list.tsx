"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { Pager } from "@/components/table/pager";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";
import { BadgeCheckIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { TYPE_LABEL } from "../../constants";
import { PAGE_SIZE, useOrganizations } from "../../queries/organization";

/** /organizations: the public register of verified organizations. */
export function OrganizationList() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const { data, isLoading, isError, isPlaceholderData, refetch } = useOrganizations({ page, pageSize: PAGE_SIZE });
  const { account, isLoading: sessionLoading } = useAuth();
  const hydrated = useHydrated();

  // Signed-out visitors see it too: the protected page sends them to sign in first.
  const canRegister = hydrated && !sessionLoading && !account?.membership && account?.platformRole !== "SYSTEM_ADMIN";

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-5 pt-26 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">Organizations</h1>
          <p className="mt-3 font-mono text-xs text-muted-foreground">Verified on Clarix · simulated data</p>
        </div>
        {canRegister && (
          <Link href="/organizations/apply" className={cn(buttonVariants(), "h-10 rounded-sm px-4")}>
            Register an organization
          </Link>
        )}
      </div>

      <div className="rounded-sm border border-border bg-card">
        {isLoading ? (
          <ul aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 last:border-b-0">
                <Skeleton className="h-4 w-64 max-w-[60%]" />
                <Skeleton className="h-3 w-24" />
              </li>
            ))}
          </ul>
        ) : isError ? (
          <div className="px-5 py-14 text-center">
            <p className="text-sm text-muted-foreground">Couldn&apos;t load organizations.</p>
            <Button variant="outline" size="sm" className="mt-3 rounded-sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : !data?.items.length ? (
          <p className="px-5 py-14 text-center text-sm text-muted-foreground">No verified organizations yet.</p>
        ) : (
          <ul className={cn("transition-opacity", isPlaceholderData && "opacity-60")} aria-busy={isPlaceholderData}>
            {data.items.map((org) => (
              <li key={org.id} className="flex flex-col gap-1.5 border-b border-border px-5 py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span className="flex min-w-0 items-center gap-3">
                  <EntityAvatar url={org.logoUrl} id={org.id} name={org.name} size={36} kind="organization" />
                  <span className="min-w-0 font-medium text-foreground">{org.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="font-mono text-xs text-muted-foreground">{TYPE_LABEL[org.type]}</span>
                  <Badge variant="outline" className="rounded-sm border-chart-2/40 text-chart-2">
                    <BadgeCheckIcon data-icon="inline-start" aria-hidden="true" />
                    Verified
                  </Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Pager page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPage={(next) => router.replace(next > 1 ? `${pathname}?page=${next}` : pathname, { scroll: false })} />
    </main>
  );
}
