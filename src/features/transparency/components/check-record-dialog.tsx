"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { addressUrl, shortHex, txUrl } from "@/lib/etherscan";
import { dateTimeFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { CheckIcon, ClockIcon, RotateCcwIcon, WifiOffIcon, XIcon, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { checkLocally, fingerprintBars, readRoot, type LocalCheck } from "../lib/verify";
import { useActivityProof } from "../queries";

// "Check this record": the browser rebuilds the record's fingerprint from what is published, climbs its proof to the
// batch's fingerprint and compares that with the one read straight from the blockchain. The picture is the check:
// three fingerprints drawn as bars, which line up when the record is unchanged.

type Outcome = "loading" | "verified" | "mismatch" | "pending" | "offline" | "unavailable";

const RESULT: Record<Exclude<Outcome, "loading">, { title: string; body: string; icon: LucideIcon; tone: string }> = {
  verified: { title: "Verified", body: "Matches the blockchain.", icon: CheckIcon, tone: "chart-2" },
  mismatch: { title: "Doesn't match", body: "Differs from the blockchain. Don't rely on it.", icon: XIcon, tone: "destructive" },
  pending: { title: "Recording soon", body: "Check again in about 10 minutes.", icon: ClockIcon, tone: "muted-foreground" },
  offline: { title: "Can't reach it", body: "Try again, or check on Etherscan.", icon: WifiOffIcon, tone: "primary" },
  unavailable: { title: "Can't check this", body: "This record isn't available to check.", icon: XIcon, tone: "muted-foreground" },
};

// The visual's palette is fixed: the panel is dark in both themes, like the Flow.
const C = { panel: "#101417", node: "#1E252B", line: "#2E3740", mute: "#8A9399", ink: "#E4E2DC", brass: "#C9A66B", sage: "#7F9A8E", warn: "#B86B5E" };

type Point = { x: number; y: number };
type Layout = { w: number; h: number; record: Point; group: Point; chain: Point; node: { w: number; h: number }; merge: (i: number, n: number) => Point; sibling: (i: number, n: number) => Point };

const WIDE: Layout = {
  w: 1000,
  h: 300,
  node: { w: 150, h: 84 },
  record: { x: 105, y: 150 },
  group: { x: 700, y: 150 },
  chain: { x: 895, y: 150 },
  merge: (i, n) => ({ x: 215 + ((i + 1) * 370) / (n + 1), y: 150 }),
  sibling: (i, n) => ({ x: 215 + ((i + 1) * 370) / (n + 1), y: i % 2 ? 250 : 50 }),
};
const TALL: Layout = {
  w: 320,
  h: 440,
  node: { w: 150, h: 76 },
  record: { x: 160, y: 392 },
  group: { x: 160, y: 160 },
  chain: { x: 160, y: 46 },
  merge: (i, n) => ({ x: 160, y: 346 - ((i + 1) * 140) / (n + 1) }),
  sibling: (i, n) => ({ x: i % 2 ? 270 : 50, y: 346 - ((i + 1) * 140) / (n + 1) }),
};

function Fingerprint({ at, size, bars, color, shown, delay = 0, still }: { at: Point; size: Layout["node"]; bars: number[]; color: string; shown: boolean; delay?: number; still: boolean }) {
  const bw = 6;
  const gap = 3.5;
  const total = bars.length * bw + (bars.length - 1) * gap;
  const x0 = at.x - total / 2;
  const base = at.y + size.h / 2 - 14;
  const max = 34;
  return (
    <g>
      {bars.map((b, i) => (
        <rect
          key={i}
          x={x0 + i * (bw + gap)}
          y={base - b * max}
          width={bw}
          height={b * max}
          rx={1.5}
          fill={color}
          style={{
            transformBox: "fill-box",
            transformOrigin: "bottom",
            transform: `scaleY(${shown ? 1 : 0.04})`,
            transition: still ? "none" : `transform 320ms cubic-bezier(.2,.8,.2,1) ${delay + i * 45}ms, fill 300ms ease`,
          }}
        />
      ))}
    </g>
  );
}

function Node({ at, size, label, border, fill = C.node }: { at: Point; size: Layout["node"]; label: string; border: string; fill?: string }) {
  return (
    <g>
      <rect x={at.x - size.w / 2} y={at.y - size.h / 2} width={size.w} height={size.h} rx={12} fill={fill} stroke={border} strokeWidth={1.5} style={{ transition: "stroke 300ms ease" }} />
      <text x={at.x - size.w / 2 + 14} y={at.y - size.h / 2 + 22} fill={C.mute} fontFamily="var(--font-plex-mono), monospace" fontSize={10.5} letterSpacing="0.12em">
        {label.toUpperCase()}
      </text>
    </g>
  );
}

function Picture({ layout, stage, check, chainRoot, outcome, still }: { layout: Layout; stage: number; check: LocalCheck | null; chainRoot: string | null; outcome: Outcome; still: boolean }) {
  const { record, group, chain, node } = layout;
  const steps = Math.max(0, (check?.path.length ?? 1) - 1);
  const done = stage >= 5;
  const pathColor = done ? (outcome === "verified" ? C.sage : outcome === "mismatch" ? C.warn : outcome === "pending" ? C.mute : C.brass) : C.brass;
  const anchored = outcome !== "pending";
  const chainColor = done && outcome === "mismatch" ? C.warn : done && outcome === "verified" ? C.sage : C.line;
  const t = (ms: number, delay = 0) => (still ? "none" : `all ${ms}ms cubic-bezier(.4,0,.2,1) ${delay}ms`);
  const climbMs = 900;
  const horizontal = layout === WIDE;
  const from = horizontal ? { x: record.x + node.w / 2, y: record.y } : { x: record.x, y: record.y - node.h / 2 };
  const to = horizontal ? { x: group.x - node.w / 2, y: group.y } : { x: group.x, y: group.y + node.h / 2 };
  const beamFrom = horizontal ? { x: group.x + node.w / 2, y: group.y } : { x: group.x, y: group.y - node.h / 2 };
  const beamTo = horizontal ? { x: chain.x - node.w / 2 + 10, y: chain.y } : { x: chain.x, y: chain.y + node.h / 2 };
  const eq = { x: (beamFrom.x + beamTo.x) / 2, y: (beamFrom.y + beamTo.y) / 2 };
  const spark = stage >= 2 ? to : from;
  const eqText = !done ? "" : outcome === "verified" ? "=" : outcome === "mismatch" ? "≠" : outcome === "pending" ? "…" : "?";

  return (
    <svg viewBox={`0 0 ${layout.w} ${layout.h}`} className="h-auto w-full" aria-hidden="true">
      {/* Siblings swing in at each step and fuse with the climbing fingerprint. */}
      {Array.from({ length: steps }, (_, i) => {
        const m = layout.merge(i, steps);
        const s = layout.sibling(i, steps);
        const lit = stage >= 2;
        const delay = (i / Math.max(1, steps)) * climbMs;
        return (
          <g key={i}>
            <line x1={s.x} y1={s.y} x2={m.x} y2={m.y} stroke={C.line} strokeWidth={1.5} strokeDasharray="3 4" style={{ opacity: lit ? 1 : 0, transition: t(250, delay) }} />
            <circle cx={s.x} cy={s.y} r={6} fill="#262E35" stroke={lit ? C.mute : C.line} strokeWidth={1.5} style={{ transition: t(250, delay) }} />
            <circle cx={m.x} cy={m.y} r={lit ? 6 : 3} fill={pathColor} style={{ opacity: lit ? 1 : 0.25, transition: t(260, delay + 120) }} />
          </g>
        );
      })}
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} pathLength={1} stroke={pathColor} strokeWidth={3} strokeLinecap="round" strokeDasharray="1" style={{ strokeDashoffset: stage >= 2 ? 0 : 1, transition: still ? "none" : `stroke-dashoffset ${climbMs}ms linear, stroke 300ms ease` }} />
      <circle
        r={5}
        fill={C.ink}
        style={{
          transform: `translate(${spark.x}px, ${spark.y}px)`,
          opacity: stage === 2 ? 1 : 0,
          filter: `drop-shadow(0 0 6px ${C.brass})`,
          transition: still ? "none" : `transform ${climbMs}ms linear, opacity 200ms ease`,
        }}
      />
      {anchored && (
        <line
          x1={beamFrom.x}
          y1={beamFrom.y}
          x2={beamTo.x}
          y2={beamTo.y}
          stroke={outcome === "offline" && done ? C.brass : pathColor}
          strokeWidth={2.5}
          strokeDasharray={outcome === "offline" && done ? "2 8" : "6 6"}
          className={cn(stage === 4 && !still && "motion-safe:animate-[check-beam_700ms_linear_infinite]")}
          style={{ opacity: stage >= 4 ? 1 : 0, transition: t(300) }}
        />
      )}
      <text x={eq.x} y={eq.y + (horizontal ? -14 : 6)} textAnchor={horizontal ? "middle" : "start"} dx={horizontal ? 0 : 18} fill={chainColor === C.line ? C.mute : chainColor} fontFamily="var(--font-plex-mono), monospace" fontSize={22} fontWeight={700}>
        {eqText}
      </text>

      <Node at={record} size={node} label="This record" border={C.line} />
      <Fingerprint at={record} size={node} bars={fingerprintBars(check?.leaf ?? null)} color={C.brass} shown={stage >= 1} still={still} />
      <Node at={group} size={node} label="Group" border={stage >= 3 ? pathColor : C.line} />
      <Fingerprint at={group} size={node} bars={fingerprintBars(check?.root ?? null)} color={done && outcome === "verified" ? C.sage : C.brass} shown={stage >= 3 && anchored} still={still} />
      <Node at={chain} size={node} label="Blockchain" border={chainColor} fill="#161C21" />
      <Fingerprint at={chain} size={node} bars={fingerprintBars(chainRoot)} color={outcome === "mismatch" ? C.warn : C.sage} shown={stage >= 4 && !!chainRoot} delay={150} still={still} />
      {stage >= 4 && !chainRoot && anchored && outcome === "loading" && (
        <rect x={chain.x - node.w / 2 + 14} y={chain.y + 2} width={node.w - 28} height={20} rx={4} fill={C.line} className="motion-safe:animate-pulse" />
      )}
      {horizontal && (
        <text x={(from.x + to.x) / 2} y={290} textAnchor="middle" fill={C.mute} fontFamily="var(--font-plex-mono), monospace" fontSize={11}>
          {anchored && check ? `${steps} ${steps === 1 ? "step" : "steps"}` : ""}
        </text>
      )}
    </svg>
  );
}

export type CheckSubject = { activityId: string; line: string };

/** The check, as a large modal (full screen on a phone). Opens when `subject` is set. */
export function CheckRecordDialog({ subject, onClose }: { subject: CheckSubject | null; onClose: () => void }) {
  return (
    <Dialog open={subject !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="z-70 max-h-dvh gap-0 overflow-y-auto p-0 sm:max-w-[1040px] max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none"
      >
        {subject && <Check key={subject.activityId} subject={subject} />}
      </DialogContent>
    </Dialog>
  );
}

function Check({ subject }: { subject: CheckSubject }) {
  const still = useReducedMotion();
  const proof = useActivityProof(subject.activityId);
  const anchor = proof.data?.anchor ?? null;
  const check = proof.data ? checkLocally({ record: proof.data.record, privateDigest: proof.data.privateDigest, leafHash: proof.data.leafHash, anchor }) : null;
  const chain = useQuery({
    queryKey: ["sepolia-root", anchor?.batchNumber],
    queryFn: ({ signal }) => readRoot(anchor!.batchNumber, { signal }),
    enabled: !!anchor && !!check?.contractMatches,
    retry: 1,
    staleTime: Infinity,
  });
  const chainRoot = chain.data ?? null;

  const outcome: Outcome = proof.isError
    ? "unavailable"
    : !check
      ? "loading"
      : !check.leafMatches || !check.contractMatches
        ? "mismatch"
        : !anchor
          ? "pending"
          : chain.isError
            ? "offline"
            : !chainRoot
              ? "loading"
              : chainRoot === check.root
                ? "verified"
                : "mismatch";

  // The sequence: 1 fingerprint, 2 climb, 3 group, 4 blockchain, 5 result. Replay runs it again.
  const [run, setRun] = useState(0);
  const [stage, setStage] = useState(0);
  const ready = outcome !== "loading";
  useEffect(() => {
    if (still) return;
    const timers = [
      window.setTimeout(() => setStage(1), 150),
      window.setTimeout(() => setStage(2), 700),
      window.setTimeout(() => setStage(3), 1700),
      window.setTimeout(() => setStage(4), 2000),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [run, still]);
  useEffect(() => {
    if (still || stage !== 4 || !ready) return;
    const timer = window.setTimeout(() => setStage(5), 600);
    return () => window.clearTimeout(timer);
  }, [stage, ready, still]);
  const shown = still ? (ready ? 5 : 0) : stage;
  const done = shown >= 5;
  const result = done && outcome !== "loading" ? RESULT[outcome] : null;
  const pills: [string, "ok" | "bad" | "wait"][] = [
    ["Fingerprint", !check ? "wait" : check.leafMatches ? "ok" : "bad"],
    ["Group", !anchor ? "wait" : check?.contractMatches ? "ok" : "bad"],
    ["Blockchain", outcome === "verified" ? "ok" : outcome === "mismatch" || outcome === "offline" ? "bad" : "wait"],
  ];

  function replay() {
    setStage(0);
    setRun((n) => n + 1);
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-start gap-3 px-5 pt-5 pb-4 sm:px-7">
        <div className="mr-auto min-w-0">
          <DialogTitle className="font-heading text-3xl leading-none font-extrabold text-foreground uppercase">Check this record</DialogTitle>
          <DialogDescription className="mt-1.5 text-[13px] text-muted-foreground">{subject.line}</DialogDescription>
        </div>
        <DialogClose render={<Button variant="outline" size="icon" className="rounded-sm" aria-label="Close" />}>
          <XIcon aria-hidden="true" />
        </DialogClose>
      </div>

      <div className="relative overflow-hidden border-y border-[#2E3740]" style={{ background: C.panel }}>
        <div className="pointer-events-none absolute inset-0 overflow-hidden p-2 font-mono text-[11px] leading-[22px] break-all text-[#E4E2DC] opacity-[0.05] select-none" aria-hidden="true">
          {(check?.path.join("").replaceAll("0x", "") ?? "").repeat(4)}
        </div>
        <div className="relative mx-auto max-w-[1000px] px-2 max-sm:hidden" role="img" aria-label={result ? `${result.title}. ${result.body}` : "Checking the record against the blockchain"}>
          <Picture layout={WIDE} stage={shown} check={check} chainRoot={chainRoot} outcome={outcome} still={still} />
        </div>
        <div className="relative mx-auto max-w-[340px] px-2 sm:hidden" aria-hidden="true">
          <Picture layout={TALL} stage={shown} check={check} chainRoot={chainRoot} outcome={outcome} still={still} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-7 gap-y-4 px-5 py-5 sm:px-7" aria-live="polite">
        <div className="mr-auto flex min-h-14 items-center gap-4">
          {result ? (
            <>
              <span
                className={cn("grid size-14 shrink-0 place-items-center rounded-full text-background", !still && "motion-safe:animate-[check-stamp_180ms_cubic-bezier(.2,.8,.2,1)]")}
                style={{ background: `var(--${result.tone})` }}
              >
                <result.icon className="size-7" strokeWidth={2.6} aria-hidden="true" />
              </span>
              <span>
                <span className="block font-heading text-[2.6rem] leading-none font-extrabold uppercase" style={{ color: `var(--${result.tone})` }}>
                  {result.title}
                </span>
                <span className="mt-1 block text-[15px]">{result.body}</span>
              </span>
            </>
          ) : (
            <span className="font-mono text-sm text-muted-foreground">Checking…</span>
          )}
        </div>
        <ol className="flex flex-wrap gap-2">
          {pills.map(([label, state]) => (
            <li
              key={label}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs",
                !done || state === "wait" ? "border-border text-muted-foreground" : state === "ok" ? "border-chart-2 text-chart-2" : "border-destructive text-destructive",
              )}
            >
              <span aria-hidden="true">{!done || state === "wait" ? "·" : state === "ok" ? "✓" : "✕"}</span>
              {label}
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-border bg-card px-5 py-3.5 sm:px-7">
        <details className="mr-auto min-w-0 text-[13px] [&[open]]:basis-full">
          <summary className="cursor-pointer font-medium">Technical details</summary>
          {proof.data && check && (
            <dl className="mt-3 grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-3 gap-y-1.5 font-mono text-xs">
              <dt className="text-muted-foreground">Published fields</dt>
              <dd className="break-all">{JSON.stringify(proof.data.record)}</dd>
              <dt className="text-muted-foreground">Record fingerprint</dt>
              <dd className="break-all">{check.leaf}</dd>
              <dt className="text-muted-foreground">Hidden details</dt>
              <dd className="break-all">{proof.data.privateDigest}</dd>
              {anchor && (
                <>
                  <dt className="text-muted-foreground">Proof steps</dt>
                  <dd className="break-all">{anchor.proof.length ? anchor.proof.map(shortHex).join(", ") : "none"}</dd>
                  <dt className="text-muted-foreground">Group fingerprint</dt>
                  <dd className="break-all">{check.root}</dd>
                  <dt className="text-muted-foreground">On the blockchain</dt>
                  <dd className="break-all">{chainRoot ?? (chain.isError ? "not reached" : "…")}</dd>
                  <dt className="text-muted-foreground">Group</dt>
                  <dd>
                    #{anchor.batchNumber} · {anchor.leafCount} records · {dateTimeFormat.format(new Date(anchor.anchoredAt))}
                  </dd>
                  <dt className="text-muted-foreground">Contract</dt>
                  <dd>
                    <a href={addressUrl(anchor.contractAddress)} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">
                      {shortHex(anchor.contractAddress)} ↗
                    </a>{" "}
                    · Sepolia
                  </dd>
                  {anchor.chainTxHash && (
                    <>
                      <dt className="text-muted-foreground">Transaction</dt>
                      <dd>
                        <a href={txUrl(anchor.chainTxHash)} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">
                          {shortHex(anchor.chainTxHash)} ↗
                        </a>
                      </dd>
                    </>
                  )}
                </>
              )}
            </dl>
          )}
        </details>
        {(outcome === "offline" || outcome === "mismatch") && anchor && (
          <a href={`${addressUrl(anchor.contractAddress)}#readContract`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-sm border border-border px-3 text-[13px] font-medium hover:bg-muted">
            Check on Etherscan ↗
          </a>
        )}
        {!still && (
          <Button variant="outline" className="rounded-sm" onClick={replay} disabled={!done}>
            <RotateCcwIcon aria-hidden="true" />
            Replay
          </Button>
        )}
        <DialogClose render={<Button className="rounded-sm" />}>Done</DialogClose>
      </div>
    </div>
  );
}
