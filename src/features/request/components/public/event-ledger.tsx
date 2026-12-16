"use client";

import { Skeleton } from "@/components/ui/skeleton";
import type { PublicLedgerAction, PublicLedgerItem } from "@/lib/api";
import { formatQuantity } from "@/lib/quantity";
import { displayUnit, formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import {
  ArrowRightIcon,
  FlagIcon,
  HandCoinsIcon,
  PackageCheckIcon,
  ShieldCheckIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useOnPublicEvent } from "../../hooks/use-on-public-event";
import { useEventLedger } from "../../queries";

const LOOK: Record<PublicLedgerAction, { icon: LucideIcon; tone: string }> = {
  ASSIGNMENT_ACCEPTED: {
    icon: PackageCheckIcon,
    tone: "bg-primary/12 text-primary",
  },
  MISSION_COMPLETED: { icon: FlagIcon, tone: "bg-chart-2/15 text-chart-2" },
  DONATION_CONFIRMED: {
    icon: HandCoinsIcon,
    tone: "bg-chart-1/15 text-chart-1",
  },
};

// A clock that ticks every 30 s, so "2 min ago" stays current.
let now = 0;
const subscribeClock = (onChange: () => void) => {
  now = Date.now();
  const timer = window.setInterval(() => {
    now = Date.now();
    onChange();
  }, 30_000);
  return () => window.clearInterval(timer);
};
const useNow = () =>
  useSyncExternalStore(
    subscribeClock,
    () => now || Date.now(),
    () => 0,
  );

function ago(at: string, current: number) {
  if (!current) return "";
  const minutes = Math.round((current - Date.parse(at)) / 60_000);
  return minutes < 1
    ? "just now"
    : minutes < 60
      ? `${minutes} min ago`
      : minutes < 1440
        ? `${Math.round(minutes / 60)} h ago`
        : `${Math.round(minutes / 1440)} d ago`;
}

function sentence(e: PublicLedgerItem) {
  const qty =
    e.quantity &&
    `${formatQuantity(e.quantity.value)} ${displayUnit(e.quantity.unit)}`;
  const who = e.organization?.name;
  const item = e.itemDescription ?? "a request";
  switch (e.action) {
    case "ASSIGNMENT_ACCEPTED":
      return (
        <>
          <b className="font-semibold">{who ?? "An organization"}</b> committed{" "}
          {qty} of {item}
        </>
      );
    case "MISSION_COMPLETED":
      return (
        <>
          <b className="font-semibold">{who ?? "An organization"}</b> delivered{" "}
          {qty} of {item}
        </>
      );
    case "DONATION_CONFIRMED":
      return (
        <>
          A donor gave{" "}
          <b className="font-semibold">
            {e.tokenAmount ? formatAmount(e.tokenAmount) : "—"} {TOKEN_SYMBOL}
          </b>{" "}
          for {item}
        </>
      );
  }
}

/**
 * The event's live ledger in the page's rail: its newest public records, each opening its request. New records arrive
 * as they happen (a live push, with a timed read as the fallback) and slide in.
 */
export function EventLedger({
  eventId,
  onOpenRequest,
}: {
  eventId: string;
  onOpenRequest: (requestId: string) => void;
}) {
  const ledger = useEventLedger(eventId);
  useOnPublicEvent(eventId, () => void ledger.refetch());
  const current = useNow();
  const items = ledger.data?.items ?? [];

  return (
    <section
      aria-labelledby="ledger-heading"
      className="grid gap-3 rounded-sm border border-border bg-card p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="ledger-heading"
          className="font-heading text-xl leading-none font-extrabold text-foreground uppercase"
        >
          Live ledger
        </h2>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">
          <span className="relative flex size-2" aria-hidden="true">
            <span className="absolute inline-flex size-full rounded-full bg-chart-2 opacity-70 motion-safe:animate-ping" />
            <span className="relative inline-flex size-2 rounded-full bg-chart-2" />
          </span>
          Live
        </span>
      </div>

      {ledger.isLoading ? (
        <div className="grid gap-2" aria-busy="true">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      ) : ledger.isError ? (
        <p className="text-sm text-muted-foreground">
          Couldn&apos;t load the ledger.{" "}
          <button
            type="button"
            className="text-foreground underline underline-offset-4"
            onClick={() => ledger.refetch()}
          >
            Retry
          </button>
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-sm border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
          Nothing recorded yet.
        </p>
      ) : (
        <ol className="grid divide-y divide-border">
          {items.map((e) => {
            const look = LOOK[e.action];
            const body = (
              <>
                <span
                  className={cn(
                    "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full",
                    look.tone,
                  )}
                  aria-hidden="true"
                >
                  <look.icon className="size-3.5" />
                </span>
                <span className="grid min-w-0 gap-0.5">
                  <span className="text-[13px] leading-snug wrap-break-word">
                    {sentence(e)}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 font-mono text-[11px] text-muted-foreground">
                    <time dateTime={e.occurredAt}>
                      {ago(e.occurredAt, current)}
                    </time>
                    {e.anchor ? (
                      <span className="inline-flex items-center gap-1 text-chart-2">
                        <ShieldCheckIcon
                          className="size-3"
                          aria-hidden="true"
                        />
                        on blockchain
                      </span>
                    ) : (
                      <span>recording soon</span>
                    )}
                  </span>
                </span>
              </>
            );
            return (
              <li
                key={e.activityId}
                className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1"
              >
                {e.request ? (
                  <button
                    type="button"
                    onClick={() => onOpenRequest(e.request!.id)}
                    className="flex w-full items-start gap-2.5 rounded-sm py-2.5 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {body}
                  </button>
                ) : (
                  <div className="flex items-start gap-2.5 py-2.5">{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <Link
        href={`/events/${eventId}/report`}
        className="inline-flex w-max items-center gap-1 text-[13px] text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
      >
        Full record
        <ArrowRightIcon className="size-3.5" aria-hidden="true" />
      </Link>
    </section>
  );
}
