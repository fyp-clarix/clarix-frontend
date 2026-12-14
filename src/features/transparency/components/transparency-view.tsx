"use client";

import { Pager } from "@/components/table/pager";
import { TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { dateTimeFormat } from "@/lib/format";
import { InfoIcon, ListIcon, WaypointsIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLedger, type Ledger } from "../hooks/use-ledger";
import { useAnchorBatches } from "../queries";
import { CheckRecordDialog, type CheckSubject } from "./check-record-dialog";
import {
  isMoney,
  organizationsOf,
  type LedgerEntry,
  type LedgerSummary,
} from "../lib/ledger";
import { FlowView } from "./flow-view";
import { checkLine, LedgerList } from "./ledger-list";

type View = "flow" | "ledger";
type Kind = "all" | "money" | "aid";

const LEDGER_ROWS = 10;
const sectionTitle =
  "font-heading text-3xl leading-none font-extrabold text-foreground uppercase";
const sectionLabel =
  "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";
const count = new Intl.NumberFormat("en-MY");
const ACTION_LABEL: Record<string, string> = {
  ASSIGNMENT_ACCEPTED: "stock commitments accepted",
  MISSION_COMPLETED: "missions completed",
  DONATION_CONFIRMED: "donations confirmed",
};
const trnsk = new Intl.NumberFormat("en-MY", { maximumFractionDigits: 0 });

function Spark({ values, bars }: { values: number[]; bars?: boolean }) {
  const W = 120;
  const H = 40;
  const max = Math.max(1, ...values);
  if (bars) {
    return (
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-10 w-30 overflow-visible"
        aria-hidden="true"
      >
        {values.map((v, i) => {
          const h = Math.max(1, (v / max) * (H - 6));
          return (
            <rect
              key={i}
              x={i * (W / values.length) + 3}
              y={H - h}
              width={W / values.length - 6}
              height={h}
              rx={2}
              className="fill-chart-2"
              fillOpacity={i === values.length - 1 ? 1 : 0.45}
            />
          );
        })}
      </svg>
    );
  }
  const pts = values.map((v, i) => [
    (i / (values.length - 1)) * W,
    H - 4 - (v / max) * (H - 10),
  ]);
  const line = pts
    .map(([x, y], i) => `${i ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const [ex, ey] = pts[pts.length - 1];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-10 w-30 overflow-visible"
      aria-hidden="true"
    >
      <line x1={0} x2={W} y1={H - 0.5} y2={H - 0.5} className="stroke-border" />
      <path
        d={`${line} L ${W} ${H} L 0 ${H} Z`}
        className="fill-event-2"
        fillOpacity={0.16}
      />
      <path
        d={line}
        fill="none"
        className="stroke-event-2"
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <circle
        cx={ex}
        cy={ey}
        r={3.2}
        className="fill-event-2 stroke-card"
        strokeWidth={1.5}
      />
    </svg>
  );
}

function Tiles({ summary }: { summary: LedgerSummary }) {
  const tile =
    "grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-1 rounded-sm border border-border bg-card px-4 py-3.5";
  const value =
    "font-heading text-3xl leading-none font-extrabold tabular-nums";
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const unit = (
    <small className="ml-1 font-mono text-xs font-normal text-muted-foreground">
      {TOKEN_SYMBOL}
    </small>
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div className={tile}>
        <span className={cn(sectionLabel, "col-span-2")}>
          Donated · last 7 days
        </span>
        <span className={value}>
          {trnsk.format(sum(summary.donatedByDay))}
          {unit}
        </span>
        <span className="row-span-2 self-center">
          <Spark values={summary.donatedByDay} />
        </span>
        <span className="text-xs text-muted-foreground">
          to organizations and members&apos; requests
        </span>
      </div>
      <div className={tile}>
        <span className={cn(sectionLabel, "col-span-2")}>
          Aid movements · last 7 days
        </span>
        <span className={value}>{sum(summary.aidByDay)}</span>
        <span className="row-span-2 self-center">
          <Spark values={summary.aidByDay} bars />
        </span>
        <span className="text-xs text-muted-foreground">
          stock committed and missions completed
        </span>
      </div>
      <div className={tile}>
        <span className={cn(sectionLabel, "col-span-2")}>
          Cashed out · last 7 days
        </span>
        <span className={value}>
          {trnsk.format(sum(summary.cashedOutByDay))}
          {unit}
        </span>
        <span className="row-span-2 self-center">
          <Spark values={summary.cashedOutByDay} />
        </span>
        <span className="text-xs text-muted-foreground">
          sent for payout to a bank account
        </span>
      </div>
    </div>
  );
}

/**
 * How much of the activity log is on the blockchain: every action is recorded (public kinds in full, the rest only as
 * fingerprints), so recorded = all records in written batches, against all records in the log.
 */
function Integrity({ counts }: { counts: Ledger["counts"] }) {
  const batches = useAnchorBatches();
  const total = counts.reduce((sum, c) => sum + c.count, 0);
  const recorded = Math.min(
    total,
    (batches.data?.items ?? []).reduce((sum, b) => sum + b.leafCount, 0),
  );
  const latest = batches.data?.items[0];
  const pub = counts.filter((c) => c.public);
  const privateCount = counts
    .filter((c) => !c.public)
    .reduce((sum, c) => sum + c.count, 0);
  const share = total ? (recorded / total) * 100 : 0;
  return (
    <section
      aria-label="Recorded on blockchain"
      className="grid gap-6 rounded-sm border border-border bg-card px-5 py-5 sm:px-6 md:grid-cols-3 md:items-center"
    >
      <div>
        <p className={sectionLabel}>Recorded on blockchain</p>
        <p className="mt-1.5">
          <span className="font-heading text-5xl leading-none font-extrabold tabular-nums">
            {batches.isLoading ? "…" : count.format(recorded)}
          </span>
          <span className="ml-1.5 font-mono text-sm text-muted-foreground">
            of {count.format(total)} records
          </span>
        </p>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"
          role="img"
          aria-label={`${Math.round(share)}% recorded`}
        >
          <div
            className="h-full bg-chart-2 transition-[width] duration-500"
            style={{ width: `${share}%` }}
          />
        </div>
        <p className="mt-2 font-mono text-xs text-muted-foreground">
          {latest
            ? `Last recorded ${dateTimeFormat.format(new Date(latest.anchoredAt))}`
            : batches.isError
              ? "Couldn't load"
              : "Nothing recorded yet"}
        </p>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-1.5 text-[13px]">
        {pub.map((c) => (
          <div key={c.action} className="contents">
            <dt className="text-right font-mono tabular-nums">
              {count.format(c.count)}
            </dt>
            <dd>
              {ACTION_LABEL[c.action] ??
                c.action.toLowerCase().replaceAll("_", " ")}
            </dd>
          </div>
        ))}
        <dt className="text-right font-mono text-muted-foreground tabular-nums">
          {count.format(privateCount)}
        </dt>
        <dd className="text-muted-foreground">other actions, counted only</dd>
      </dl>
      <p className="text-[13px] text-muted-foreground">
        Records are written to the blockchain about every 10 minutes. Press{" "}
        <b className="font-semibold text-foreground">Check</b> on any record to
        test it in your browser.
      </p>
    </section>
  );
}

/**
 * The public record, live: the money trail (donations and cash-outs, each a Sepolia transaction) and the aid
 * movements organizations recorded. Flow shows donations and aid as light travelling to where they landed; Ledger
 * lists everything, with the transaction hash where there is one. Reading the ledger holds it still, so rows never
 * move under the cursor.
 */
export function TransparencyView() {
  const ledger = useLedger();
  const [view, setView] = useState<View>("flow");
  const [kind, setKind] = useState<Kind>("all");
  const [party, setParty] = useState("");
  const [held, setHeld] = useState<LedgerEntry[] | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const known = useRef<Set<string> | null>(null);
  const [checking, setChecking] = useState<CheckSubject | null>(null);
  const [ledgerPage, setLedgerPage] = useState(1);

  // Rows that arrive while the page is open get the slide-in.
  // The first load sets what is known; only later arrivals count as new.
  useEffect(() => {
    if (ledger.isLoading) return;
    if (!known.current) {
      known.current = new Set(ledger.entries.map((e) => e.key));
      return;
    }
    const seen = known.current;
    const added = ledger.entries
      .filter((e) => !seen.has(e.key))
      .map((e) => e.key);
    if (!added.length) return;
    added.forEach((key) => seen.add(key));
    setFresh((set) => new Set([...set, ...added]));
  }, [ledger.entries, ledger.isLoading]);

  const source = held ?? ledger.entries;
  const matching = source.filter(
    (e) =>
      (kind === "all" || (kind === "money") === isMoney(e)) &&
      (!party || organizationsOf(e).includes(party)),
  );
  const pages = Math.max(1, Math.ceil(matching.length / LEDGER_ROWS));
  const shownPage = Math.min(ledgerPage, pages);
  const rows = matching.slice(
    (shownPage - 1) * LEDGER_ROWS,
    shownPage * LEDGER_ROWS,
  );
  const hasData = ledger.entries.length > 0;

  const openParty = (name: string) => {
    setKind("all");
    setParty(name);
    setLedgerPage(1);
    setView("ledger");
  };

  const seg = (on: boolean) =>
    cn(
      "inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&_svg]:size-3.5",
      on
        ? "bg-secondary font-semibold text-foreground"
        : "text-muted-foreground hover:text-foreground",
    );

  return (
    <main className="mx-auto grid w-full max-w-7xl flex-1 content-start gap-6 px-5 pt-26 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <p className={sectionLabel}>Public record</p>
          <h1 className="mt-2 font-heading text-6xl leading-none font-extrabold text-foreground uppercase sm:text-7xl">
            Transparency
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
            Every donation, cash-out and aid movement, as it happens. Each
            record is also written to a public blockchain, so anyone can check
            it hasn&apos;t changed.
          </p>
        </div>
        {hasData && (
          <div className="flex flex-wrap items-center gap-3">
            <span
              className="inline-flex items-center gap-2 font-mono text-[11.5px] text-muted-foreground"
              aria-live="off"
            >
              <span
                className={cn(
                  "relative size-2 rounded-full",
                  held ? "bg-muted-foreground" : "bg-chart-2",
                )}
              >
                {!held && (
                  <span
                    className="absolute -inset-1 rounded-full border-[1.5px] border-chart-2 motion-safe:animate-ping"
                    aria-hidden="true"
                  />
                )}
              </span>
              {held ? "Paused while you read" : "Live"}
            </span>
            <div
              className="inline-flex overflow-hidden rounded-sm border border-border bg-card"
              role="group"
              aria-label="View"
            >
              <button
                type="button"
                aria-pressed={view === "flow"}
                className={seg(view === "flow")}
                onClick={() => setView("flow")}
              >
                <WaypointsIcon aria-hidden="true" />
                Flow
              </button>
              <button
                type="button"
                aria-pressed={view === "ledger"}
                className={cn(seg(view === "ledger"), "border-l border-border")}
                onClick={() => setView("ledger")}
              >
                <ListIcon aria-hidden="true" />
                Ledger
              </button>
            </div>
          </div>
        )}
      </div>

      {ledger.isLoading ? (
        <div className="grid gap-3" aria-busy="true">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-[31rem] w-full" />
        </div>
      ) : ledger.isError && !hasData ? (
        <div className="grid justify-items-center gap-2 rounded-sm border border-dashed border-border px-5 py-12 text-center text-sm text-muted-foreground">
          <p className="font-medium text-foreground">
            Couldn&apos;t load the public record
          </p>
          <Button
            variant="outline"
            size="sm"
            className="rounded-sm"
            onClick={ledger.retry}
          >
            Retry
          </Button>
        </div>
      ) : !hasData ? (
        <div className="grid justify-items-center gap-2 rounded-sm border border-dashed border-border px-5 py-12 text-center text-sm text-muted-foreground">
          <WaypointsIcon className="size-7" aria-hidden="true" />
          <p className="font-medium text-foreground">Nothing recorded yet</p>
          <p className="max-w-md">
            Donations, cash-outs and aid movements show here, live, as
            they&apos;re recorded.
          </p>
        </div>
      ) : (
        <>
          <Integrity counts={ledger.counts} />
          <Tiles summary={ledger.summary} />
          <h2 className={cn(sectionTitle, "mt-4")}>
            {view === "flow" ? "Where it went" : "Ledger"}
          </h2>
          {view === "flow" ? (
            <FlowView entries={ledger.entries} onPick={openParty} />
          ) : (
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div
                  role="tablist"
                  aria-label="Transaction type"
                  className="flex gap-0.5 border-b border-border"
                >
                  {(
                    [
                      ["all", "All"],
                      ["money", "Money"],
                      ["aid", "Aid movement"],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="tab"
                      aria-selected={kind === value}
                      onClick={() => {
                        setKind(value);
                        setLedgerPage(1);
                      }}
                      className={cn(
                        "-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap",
                        kind === value
                          ? "border-foreground font-semibold text-foreground"
                          : "border-transparent text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {party && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card py-0.5 pr-1 pl-3 text-[13px]">
                    Only {party}
                    <button
                      type="button"
                      aria-label="Show everyone"
                      onClick={() => {
                        setParty("");
                        setLedgerPage(1);
                      }}
                      className="grid size-5 place-items-center rounded-full bg-secondary"
                    >
                      <XIcon className="size-3" aria-hidden="true" />
                    </button>
                  </span>
                )}
              </div>
              <div
                onMouseEnter={() => setHeld(ledger.entries)}
                onMouseLeave={() => setHeld(null)}
                onFocus={() => setHeld((h) => h ?? ledger.entries)}
                onBlur={(event) =>
                  !event.currentTarget.contains(event.relatedTarget) &&
                  setHeld(null)
                }
              >
                <LedgerList
                  entries={rows}
                  fresh={fresh}
                  onCheck={(e) =>
                    e.activityId &&
                    setChecking({
                      activityId: e.activityId,
                      line: checkLine(e),
                    })
                  }
                />
              </div>
              <Pager
                page={shownPage}
                pageSize={LEDGER_ROWS}
                total={matching.length}
                onPage={setLedgerPage}
              />
            </div>
          )}
        </>
      )}

      <p className="flex max-w-[80ch] items-start gap-2 text-xs text-muted-foreground">
        <InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Donors are never named and a member appears as &ldquo;a member&rdquo;. A
        confirmed receipt proves who received the money, not how it was later
        spent. Proof of delivery is submitted by the contributing organization
        and isn&apos;t independently checked.
      </p>
      <CheckRecordDialog subject={checking} onClose={() => setChecking(null)} />
    </main>
  );
}
