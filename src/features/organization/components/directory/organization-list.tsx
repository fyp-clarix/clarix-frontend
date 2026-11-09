"use client";

import { Pager } from "@/components/table/pager";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { BadgeCheckIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MOCK_ORGANIZATIONS } from "../../mock/mock-data";
import { TYPE_LABEL } from "../../constants";
import { useMockRows, useViewer } from "../../mock/use-mock-preview";

const PAGE_SIZE = 20;

/** /organizations: the public register of verified organizations. */
export function OrganizationList() {
  // TODO(backend): GET /api/v1/organizations?limit=&offset= → { items, total, limit, offset }. The server pages; drop the slice below.
  const { rows, isLoading, isError, retry } = useMockRows(MOCK_ORGANIZATIONS);
  const viewer = useViewer();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const visible = rows?.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Signed-out visitors see it too: the protected page sends them to sign in first.
  const canRegister = !viewer.isLoading && !viewer.membership && !viewer.isSystemAdmin;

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
            <Button variant="outline" size="sm" className="mt-3 rounded-sm" onClick={retry}>
              Retry
            </Button>
          </div>
        ) : !visible?.length ? (
          <p className="px-5 py-14 text-center text-sm text-muted-foreground">No verified organizations yet.</p>
        ) : (
          <ul>
            {visible.map((org) => (
              <li key={org.id} className="flex flex-col gap-1.5 border-b border-border px-5 py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span className="min-w-0 font-medium text-foreground">{org.name}</span>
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

      <Pager page={page} pageSize={PAGE_SIZE} total={rows?.length ?? 0} onPage={(next) => router.replace(next > 1 ? `${pathname}?page=${next}` : pathname, { scroll: false })} />
    </main>
  );
}
