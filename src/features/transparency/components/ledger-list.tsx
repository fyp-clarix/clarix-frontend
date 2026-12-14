"use client";

import { cn } from "@/lib/utils";
import { shortHex, txUrl } from "@/lib/etherscan";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2Icon,
  ClockIcon,
  ExternalLinkIcon,
  FlagIcon,
  HandCoinsIcon,
  LandmarkIcon,
  ListXIcon,
  PackageCheckIcon,
  type LucideIcon,
} from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";
import type {
  LedgerEntry,
  LedgerKind,
  LedgerParty,
  LedgerTone,
} from "../lib/ledger";

const LOOK: Record<LedgerKind, { icon: LucideIcon; label: string }> = {
  DONATION: { icon: HandCoinsIcon, label: "Donation" },
  CASH_OUT: { icon: LandmarkIcon, label: "Cash-out" },
  ASSIGNMENT_ACCEPTED: { icon: PackageCheckIcon, label: "Stock committed" },
  MISSION_COMPLETED: { icon: FlagIcon, label: "Mission completed" },
};

const TONE: Record<LedgerTone, string> = {
  done: "text-chart-2",
  pending: "text-primary",
  failed: "text-destructive",
  neutral: "text-muted-foreground",
};

// A clock that ticks every 30 s, so "2 min ago" stays current without re-rendering every frame.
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

function Party({ party }: { party: LedgerParty }) {
  if (party.kind === "ORGANIZATION" || party.kind === "EVENT")
    return <b className="font-semibold">{party.name}</b>;
  return (
    <>
      {party.kind === "MEMBER"
        ? "a member"
        : party.kind === "DONORS"
          ? "A donor"
          : "a payout"}
    </>
  );
}

const Amount = ({ value }: { value: string | null }) => (
  <b className="font-semibold">
    {value ? formatAmount(value) : "—"} {TOKEN_SYMBOL}
  </b>
);

function sentence(e: LedgerEntry): ReactNode {
  switch (e.kind) {
    case "DONATION":
      return (
        <>
          A donor gave <Amount value={e.amount} /> to{" "}
          {e.to.kind === "MEMBER" ? (
            <>a member&apos;s request</>
          ) : (
            <Party party={e.to} />
          )}
          {e.item && <>: {e.item}</>}
        </>
      );
    case "CASH_OUT":
      return (
        <>
          {e.from.kind === "MEMBER" ? "A member" : <Party party={e.from} />}{" "}
          cashed out <Amount value={e.amount} />
          {e.fiat && <> for {e.fiat}</>}
        </>
      );
    case "ASSIGNMENT_ACCEPTED":
      return (
        <>
          <Party party={e.from} /> committed stock{e.item && <>: {e.item}</>}
        </>
      );
    case "MISSION_COMPLETED":
      return (
        <>
          <Party party={e.from} /> completed a mission
          {e.item && <>: {e.item}</>}
        </>
      );
  }
}

/** The ledger rows. New rows slide in with a brief highlight; the hash opens the transaction on Sepolia Etherscan. */
/** Where the record stands on the blockchain: recorded (with its batch), waiting, or not a public record (cash-outs). */
function ChainState({ entry }: { entry: LedgerEntry }) {
  // Cash-outs go to a bank, off the public record; seeded donations predate the record.
  if (!entry.activityId)
    return (
      <span className="text-xs text-muted-foreground max-sm:hidden">
        {entry.kind === "CASH_OUT" ? "Bank payout" : ""}
      </span>
    );
  if (entry.anchor)
    return (
      <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-chart-2">
        <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
        Recorded on blockchain
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
      <ClockIcon className="size-3.5" aria-hidden="true" />
      {entry.anchor === null ? "Recording soon" : "On the record"}
    </span>
  );
}

/** "Mission completed · Family food pack (40 pack) · 28 Nov 2026, 2:05 pm": the check's one-line subject. */
export const checkLine = (e: LedgerEntry) =>
  [
    LOOK[e.kind].label,
    e.item ?? (e.amount ? `${formatAmount(e.amount)} ${TOKEN_SYMBOL}` : null),
    new Date(e.occurredAt).toLocaleString("en-MY", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    }),
  ]
    .filter(Boolean)
    .join(" · ");

export function LedgerList({
  entries,
  fresh,
  onCheck,
}: {
  entries: LedgerEntry[];
  fresh: Set<string>;
  onCheck: (entry: LedgerEntry) => void;
}) {
  const current = useNow();

  if (!entries.length) {
    return (
      <div className="grid justify-items-center gap-2 rounded-sm border border-dashed border-border px-5 py-8 text-center text-sm text-muted-foreground">
        <ListXIcon className="size-6" aria-hidden="true" />
        <p className="font-medium text-foreground">
          Nothing recorded for this filter yet
        </p>
      </div>
    );
  }

  return (
    <ol className="divide-y divide-border overflow-hidden rounded-sm border border-border bg-card">
      {entries.map((e) => {
        const { icon: Icon, label } = LOOK[e.kind];
        const money = e.kind === "DONATION" || e.kind === "CASH_OUT";
        return (
          <li
            key={e.key}
            className={cn(
              "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-1 px-3.5 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] lg:grid-cols-[auto_minmax(0,1fr)_7rem_8rem_11rem_auto]",
              fresh.has(e.key) &&
                "animate-in duration-700 fade-in slide-in-from-top-3 motion-reduce:animate-none",
            )}
          >
            <span
              title={label}
              className={cn(
                "grid size-8 place-items-center rounded-full [&_svg]:size-4",
                money
                  ? "bg-event-2/15 text-event-2"
                  : "bg-chart-2/15 text-chart-2",
              )}
            >
              <Icon aria-hidden="true" />
              <span className="sr-only">{label}</span>
            </span>
            <div
              className={cn(
                "min-w-0 text-[13px] leading-snug",
                fresh.has(e.key) &&
                  "motion-safe:animate-[ledger-flash_2.4s_ease]",
              )}
            >
              {sentence(e)}
              <span className="mt-0.5 block text-[11.5px] text-muted-foreground">
                {e.event ? <>{e.event.title} · </> : null}
                <time dateTime={e.occurredAt}>
                  {ago(e.occurredAt, current)}
                </time>
              </span>
            </div>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 text-xs whitespace-nowrap max-sm:col-start-2",
                TONE[e.status.tone],
              )}
            >
              <span
                className="size-1.5 rounded-full bg-current"
                aria-hidden="true"
              />
              {e.status.label}
            </span>
            {e.txHash ? (
              <a
                href={txUrl(e.txHash)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-xs whitespace-nowrap text-muted-foreground hover:text-foreground max-sm:col-start-2"
              >
                {shortHex(e.txHash)}
                <ExternalLinkIcon className="size-3" aria-hidden="true" />
                <span className="sr-only">(opens Sepolia Etherscan)</span>
              </a>
            ) : (
              <span
                className="text-xs text-muted-foreground max-sm:hidden"
                aria-hidden="true"
              />
            )}
            <span className="max-sm:col-start-2 sm:max-lg:col-start-2">
              <ChainState entry={e} />
            </span>
            <span className="max-sm:col-start-2 sm:max-lg:col-start-3 lg:justify-self-end">
              {e.activityId && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 rounded-sm"
                  onClick={() => onCheck(e)}
                >
                  Check
                </Button>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
