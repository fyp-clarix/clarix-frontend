"use client";

import { cn } from "@/lib/utils";
import { InfoIcon, ListIcon, WaypointsIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isMoney, useLedger, type LedgerEntry, type LedgerSummary } from "../../lib/ledger";
import { sectionLabel, sectionTitle } from "../../lib/event-colors";
import { FlowView } from "./flow-view";
import { LedgerList } from "./ledger-list";

type View = "flow" | "ledger";
type Kind = "all" | "money" | "aid";

const LEDGER_ROWS = 8;
const trnsk = new Intl.NumberFormat("en-MY", { maximumFractionDigits: 0 });

function Spark({ values, bars }: { values: number[]; bars?: boolean }) {
  const W = 120;
  const H = 40;
  const max = Math.max(1, ...values);
  if (bars) {
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="h-10 w-30 overflow-visible" aria-hidden="true">
        {values.map((v, i) => {
          const h = Math.max(1, (v / max) * (H - 6));
          return <rect key={i} x={i * (W / values.length) + 3} y={H - h} width={W / values.length - 6} height={h} rx={2} className="fill-chart-2" fillOpacity={i === values.length - 1 ? 1 : 0.45} />;
        })}
      </svg>
    );
  }
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 4 - (v / max) * (H - 10)]);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const [ex, ey] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-10 w-30 overflow-visible" aria-hidden="true">
      <line x1={0} x2={W} y1={H - 0.5} y2={H - 0.5} className="stroke-border" />
      <path d={`${line} L ${W} ${H} L 0 ${H} Z`} className="fill-event-2" fillOpacity={0.16} />
      <path d={line} fill="none" className="stroke-event-2" strokeWidth={1.8} strokeLinejoin="round" />
      <circle cx={ex} cy={ey} r={3.2} className="fill-event-2 stroke-card" strokeWidth={1.5} />
    </svg>
  );
}

function Tiles({ summary }: { summary: LedgerSummary }) {
  const total = summary.confirmed + summary.pending;
  const share = total ? Math.floor((summary.confirmed / total) * 100) : 100;
  const r = 20;
  const c = 2 * Math.PI * r;
  const tile = "grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-1 rounded-sm border border-border bg-card px-4 py-3.5";
  const value = "font-heading text-3xl leading-none font-extrabold tabular-nums";
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div className={tile}>
        <span className={cn(sectionLabel, "col-span-2")}>Donated · last 7 days</span>
        <span className={value}>
          {trnsk.format(summary.donatedByDay.reduce((a, b) => a + b, 0))}
          <small className="ml-1 font-mono text-xs font-normal text-muted-foreground">TRNSK</small>
        </span>
        <span className="row-span-2 self-center">
          <Spark values={summary.donatedByDay} />
        </span>
        <span className="text-xs text-muted-foreground">to organizations and members&apos; requests</span>
      </div>
      <div className={tile}>
        <span className={cn(sectionLabel, "col-span-2")}>Aid movements · last 7 days</span>
        <span className={value}>{summary.aidByDay.reduce((a, b) => a + b, 0)}</span>
        <span className="row-span-2 self-center">
          <Spark values={summary.aidByDay} bars />
        </span>
        <span className="text-xs text-muted-foreground">allocations, dispatches and completed missions</span>
      </div>
      <div className={tile}>
        <span className={cn(sectionLabel, "col-span-2")}>Confirmed on Sepolia</span>
        <span className={value}>{share}%</span>
        <span className="row-span-2 self-center" role="img" aria-label={`${share}% confirmed`}>
          <svg viewBox="0 0 46 46" className="size-12 -rotate-90" aria-hidden="true">
            <circle cx={23} cy={23} r={r} fill="none" className="stroke-border" strokeWidth={4} />
            <circle cx={23} cy={23} r={r} fill="none" className="stroke-chart-2" strokeWidth={4} strokeLinecap="round" strokeDasharray={`${(c * share) / 100} ${c}`} />
          </svg>
        </span>
        <span className="text-xs text-muted-foreground">{summary.pending} waiting for the chain</span>
      </div>
    </div>
  );
}

/**
 * The public record, live: every donation and aid movement recorded on Ethereum Sepolia. Flow shows each one as
 * light travelling to where it landed; Ledger lists them with their transaction hash. Reading the ledger holds it
 * still, so rows never move under the cursor.
 */
export function TransparencySection() {
  const ledger = useLedger();
  const [view, setView] = useState<View>("flow");
  const [kind, setKind] = useState<Kind>("all");
  const [party, setParty] = useState("");
  const [held, setHeld] = useState<LedgerEntry[] | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const known = useRef(new Set(ledger.entries.map((e) => e.id)));

  // Rows that arrive while the page is open get the slide-in.
  useEffect(() => {
    const added = ledger.entries.filter((e) => !known.current.has(e.id)).map((e) => e.id);
    if (!added.length) return;
    added.forEach((id) => known.current.add(id));
    setFresh((set) => new Set([...set, ...added]));
  }, [ledger.entries]);

  const source = held ?? ledger.entries;
  const parties = (e: LedgerEntry) => [e.from, e.via, e.to].flatMap((p) => (p && p.kind !== "MEMBER" ? [p.name] : []));
  const rows = source.filter((e) => (kind === "all" || (kind === "money") === isMoney(e)) && (!party || parties(e).includes(party))).slice(0, LEDGER_ROWS);
  const hasData = ledger.entries.length > 0;

  const openParty = (name: string) => {
    setKind("all");
    setParty(name);
    setView("ledger");
  };

  const seg = (on: boolean) =>
    cn("inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&_svg]:size-3.5", on ? "bg-secondary font-semibold text-foreground" : "text-muted-foreground hover:text-foreground");

  return (
    <section aria-labelledby="home-transparency" className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <h2 id="home-transparency" className={sectionTitle}>Transparency</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">Every donation and aid movement, recorded on Ethereum Sepolia.</p>
        </div>
        {hasData && (
          <div className="flex flex-wrap items-center gap-3">
            {ledger.isSample && <span className="rounded-full border border-dashed border-border px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">Sample data · development preview</span>}
            <span className="inline-flex items-center gap-2 font-mono text-[11.5px] text-muted-foreground" aria-live="off">
              <span className={cn("relative size-2 rounded-full", held ? "bg-muted-foreground" : "bg-chart-2")}>
                {!held && <span className="absolute -inset-1 rounded-full border-[1.5px] border-chart-2 motion-safe:animate-ping" aria-hidden="true" />}
              </span>
              {held ? "Paused while you read" : "Live"}
            </span>
            <div className="inline-flex overflow-hidden rounded-sm border border-border bg-card" role="group" aria-label="View">
              <button type="button" aria-pressed={view === "flow"} className={seg(view === "flow")} onClick={() => setView("flow")}>
                <WaypointsIcon aria-hidden="true" />
                Flow
              </button>
              <button type="button" aria-pressed={view === "ledger"} className={cn(seg(view === "ledger"), "border-l border-border")} onClick={() => setView("ledger")}>
                <ListIcon aria-hidden="true" />
                Ledger
              </button>
            </div>
          </div>
        )}
      </div>

      {!hasData ? (
        <div className="grid justify-items-center gap-2 rounded-sm border border-dashed border-border px-5 py-12 text-center text-sm text-muted-foreground">
          <WaypointsIcon className="size-7" aria-hidden="true" />
          <p className="font-medium text-foreground">Nothing recorded yet</p>
          <p className="max-w-md">Donations and aid movements show here, live, once they&apos;re recorded on Ethereum Sepolia.</p>
        </div>
      ) : (
        <>
          {ledger.summary && <Tiles summary={ledger.summary} />}
          {view === "flow" ? (
            <FlowView entries={ledger.entries} onPick={openParty} />
          ) : (
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div role="tablist" aria-label="Transaction type" className="flex gap-0.5 border-b border-border">
                  {(
                    [
                      ["all", "All"],
                      ["money", "Donations"],
                      ["aid", "Aid movement"],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="tab"
                      aria-selected={kind === value}
                      onClick={() => setKind(value)}
                      className={cn("-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap", kind === value ? "border-foreground font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {party && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card py-0.5 pr-1 pl-3 text-[13px]">
                    Only {party}
                    <button type="button" aria-label="Show everyone" onClick={() => setParty("")} className="grid size-5 place-items-center rounded-full bg-secondary">
                      <XIcon className="size-3" aria-hidden="true" />
                    </button>
                  </span>
                )}
              </div>
              <div
                onMouseEnter={() => setHeld(ledger.entries)}
                onMouseLeave={() => setHeld(null)}
                onFocus={() => setHeld((h) => h ?? ledger.entries)}
                onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setHeld(null)}
              >
                <LedgerList entries={rows} fresh={fresh} linkHashes={!ledger.isSample} />
              </div>
            </div>
          )}
        </>
      )}

      <p className="flex max-w-[80ch] items-start gap-2 text-xs text-muted-foreground">
        <InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Token movement can be checked by anyone on Sepolia. MYR entry and payout are simulated. A confirmed receipt proves who received the tokens, not how they were later spent or that aid was delivered.
      </p>
    </section>
  );
}
