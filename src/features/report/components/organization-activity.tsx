"use client";

import { Pager } from "@/components/table/pager";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CheckRecordDialog,
  type CheckSubject,
} from "@/features/transparency/components/check-record-dialog";
import type { PublicLedger, PublicLedgerAction } from "@/lib/api";
import { dateTimeFormat } from "@/lib/format";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import {
  ClockIcon,
  FlagIcon,
  HandCoinsIcon,
  PackageCheckIcon,
  ShieldCheckIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { displayUnit, fmtQty } from "../lib/numbers";
import { useOrganizationActivity } from "../queries";

type Entry = PublicLedger["items"][number];
const PAGE_SIZE = 15;

const LOOK: Record<
  PublicLedgerAction,
  { icon: LucideIcon; label: string; tone: string }
> = {
  ASSIGNMENT_ACCEPTED: {
    icon: PackageCheckIcon,
    label: "Stock committed",
    tone: "bg-primary/12 text-primary",
  },
  MISSION_COMPLETED: {
    icon: FlagIcon,
    label: "Mission completed",
    tone: "bg-chart-2/15 text-chart-2",
  },
  DONATION_CONFIRMED: {
    icon: HandCoinsIcon,
    label: "Donation received",
    tone: "bg-chart-1/15 text-chart-1",
  },
};
const FILTERS: { value: PublicLedgerAction | null; label: string }[] = [
  { value: null, label: "All" },
  { value: "ASSIGNMENT_ACCEPTED", label: "Stock committed" },
  { value: "MISSION_COMPLETED", label: "Missions completed" },
  { value: "DONATION_CONFIRMED", label: "Donations received" },
];

function sentence(e: Entry) {
  const qty =
    e.quantity && `${fmtQty(e.quantity.value)} ${displayUnit(e.quantity.unit)}`;
  const item = e.itemDescription && (
    <strong className="font-semibold">{e.itemDescription}</strong>
  );
  switch (e.action) {
    case "ASSIGNMENT_ACCEPTED":
      return (
        <>
          Committed {qty} of {item}
        </>
      );
    case "MISSION_COMPLETED":
      return (
        <>
          Delivered {qty} of {item}
        </>
      );
    case "DONATION_CONFIRMED":
      return (
        <>
          Received{" "}
          <strong className="font-semibold">
            {e.tokenAmount ? formatAmount(e.tokenAmount) : "—"} {TOKEN_SYMBOL}
          </strong>{" "}
          for {item}
        </>
      );
  }
}

/**
 * The organization's public record, newest first: stock it committed to requests, missions it completed and donations
 * to its wallet. Each line shows whether it is recorded on the blockchain yet and can be checked against it.
 */
export function OrganizationActivity({ orgId }: { orgId: string }) {
  return (
    <PublicActivity
      filter={{ organizationId: orgId }}
      title="Activity"
      sub="Everything it did in the open, each line on the public record."
    />
  );
}

/**
 * Public records, newest first, for one organization or one event (2026-12-14: the event transparency report). Each
 * line says whether it is sealed on the blockchain yet and has a Check that verifies it in the browser.
 */
export function PublicActivity({
  filter,
  title,
  sub,
  headerExtra,
}: {
  filter: { organizationId: string } | { eventId: string };
  title: string;
  sub: string;
  /** Shown under the heading, e.g. how much of the record is sealed. */
  headerExtra?: ReactNode;
}) {
  const headingId = useId();
  const inEvent = "eventId" in filter;
  const [action, setAction] = useState<PublicLedgerAction | null>(null);
  const [page, setPage] = useState(1);
  const [checking, setChecking] = useState<CheckSubject | null>(null);
  const activity = useOrganizationActivity({
    ...filter,
    page,
    pageSize: PAGE_SIZE,
    ...(action ? { action } : {}),
  });
  const items = activity.data?.items ?? [];

  return (
    <section aria-labelledby={headingId} className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h2
            id={headingId}
            className="font-heading text-[1.75rem] leading-none font-extrabold uppercase"
          >
            {title}
          </h2>
          <p className="text-[13px] text-muted-foreground">{sub}</p>
          {headerExtra}
        </div>
        <div
          role="tablist"
          aria-label="Kind of activity"
          className="flex flex-wrap gap-1.5"
        >
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              role="tab"
              aria-selected={action === f.value}
              onClick={() => {
                setAction(f.value);
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3 py-1 font-mono text-[11px] tracking-[0.08em] uppercase transition-colors",
                action === f.value
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {activity.isLoading ? (
        <div className="grid gap-2" aria-busy="true">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : activity.isError ? (
        <div className="rounded-sm border border-border bg-card px-5 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            Couldn&apos;t load the activity.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3 rounded-sm"
            onClick={() => activity.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-sm border border-dashed border-border px-5 py-8 text-center text-sm text-muted-foreground">
          Nothing recorded here yet.
        </p>
      ) : (
        <ol
          className={cn(
            "relative grid transition-opacity",
            activity.isPlaceholderData && "opacity-60",
          )}
        >
          {/* The timeline's spine. */}
          <span
            className="absolute top-5 bottom-5 left-[19px] w-px bg-border"
            aria-hidden="true"
          />
          {items.map((e) => {
            const look = LOOK[e.action];
            return (
              <li key={e.activityId} className="relative flex gap-4 py-3">
                <span
                  className={cn(
                    "relative z-10 grid size-10 shrink-0 place-items-center rounded-full ring-4 ring-background",
                    look.tone,
                  )}
                  aria-hidden="true"
                >
                  <look.icon className="size-4.5" />
                </span>
                <div className="grid min-w-0 flex-1 gap-1 rounded-sm border border-border bg-card px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">
                      {look.label}
                    </span>
                    <time
                      className="font-mono text-[11px] text-muted-foreground"
                      dateTime={e.occurredAt}
                    >
                      {dateTimeFormat.format(new Date(e.occurredAt))}
                    </time>
                  </div>
                  <p className="text-[14px] leading-snug">{sentence(e)}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted-foreground">
                    {e.request && (
                      <Link
                        href={
                          e.event
                            ? `/events/${e.event.id}?request=${e.request.id}`
                            : `/appeals/${e.request.id}`
                        }
                        className="hover:text-foreground hover:underline"
                      >
                        {e.request.title}
                      </Link>
                    )}
                    {e.event && !inEvent && (
                      <Link
                        href={`/events/${e.event.id}`}
                        className="hover:text-foreground hover:underline"
                      >
                        {e.event.title}
                      </Link>
                    )}
                    <span className="ml-auto flex items-center gap-2">
                      {e.anchor ? (
                        <span className="inline-flex items-center gap-1 text-chart-2">
                          <ShieldCheckIcon
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          On the blockchain · batch {e.anchor.batchNumber}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <ClockIcon className="size-3.5" aria-hidden="true" />
                          Waiting to be recorded
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setChecking({
                            activityId: e.activityId,
                            line: `${look.label} · ${e.itemDescription ?? ""}`.trim(),
                          })
                        }
                        className="font-medium text-primary hover:underline"
                      >
                        Check
                      </button>
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {activity.data && (
        <Pager
          page={page}
          pageSize={PAGE_SIZE}
          total={activity.data.total}
          onPage={setPage}
        />
      )}
      <CheckRecordDialog subject={checking} onClose={() => setChecking(null)} />
    </section>
  );
}
