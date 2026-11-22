"use client";

import { Pager } from "@/components/table/pager";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusLabel } from "@/features/event/components/status-label";
import { EVENT_STATUS } from "@/features/event/constants";
import { dateFormat } from "@/lib/format";
import { plural } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PAGE_SIZE, usePublicEvents } from "../../queries";

/** /events: the public list of simulated relief events that have their lead. */
export function PublicEventsView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const { data, isLoading, isError, isPlaceholderData, refetch } = usePublicEvents({ page, pageSize: PAGE_SIZE });

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-5 pt-26 pb-16">
      <div>
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">Events</h1>
        <p className="mt-3 max-w-prose font-mono text-xs text-muted-foreground">Simulated relief operations · synthetic needs at real public places</p>
      </div>

      {isLoading ? (
        <div className="grid gap-3" aria-busy="true">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : isError ? (
        <div className="rounded-sm border border-border bg-card px-5 py-14 text-center">
          <p className="text-sm text-muted-foreground">Couldn&apos;t load events.</p>
          <Button variant="outline" size="sm" className="mt-3 rounded-sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : !data?.items.length ? (
        <p className="rounded-sm border border-dashed border-border px-5 py-14 text-center text-sm text-muted-foreground">No events yet.</p>
      ) : (
        <ul className={cn("grid gap-3 transition-opacity", isPlaceholderData && "opacity-60")} aria-busy={isPlaceholderData}>
          {data.items.map((event) => (
            <li key={event.id}>
              <Link
                href={`/events/${event.id}`}
                className="group grid gap-2 rounded-sm border border-border bg-card p-5 transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <StatusLabel status={EVENT_STATUS[event.status]} />
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">{dateFormat.format(new Date(event.createdAt))}</span>
                </div>
                <span className="flex items-center justify-between gap-3">
                  <span className="font-heading text-2xl leading-tight font-extrabold text-foreground uppercase">{event.title}</span>
                  <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
                <span className="text-sm text-muted-foreground">
                  {event.leadOrganization ? `Led by ${event.leadOrganization.name}` : "Lead to be confirmed"} · {plural(event.requestCount, "request")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Pager page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPage={(next) => router.replace(next > 1 ? `${pathname}?page=${next}` : pathname, { scroll: false })} />
    </main>
  );
}
