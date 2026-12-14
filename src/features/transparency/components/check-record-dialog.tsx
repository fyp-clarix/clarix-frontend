"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { addressUrl, shortHex, txUrl } from "@/lib/etherscan";
import { dateTimeFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { RotateCcwIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { drawn } from "../lib/merkle-layout";
import { checkLocally, readRoot } from "../lib/verify";
import { useActivityProof } from "../queries";
import { CheckResult, RESULT } from "./check-result";
import {
  GROW_MS,
  MerklePicture,
  stagesOf,
  TALL,
  WIDE,
  type Outcome,
} from "./merkle-picture";

// "Check this record": the browser rebuilds the record's fingerprint from what is published, combines it with its
// neighbours up to the Merkle root and compares that with the root read straight from the blockchain.

export type CheckSubject = { activityId: string; line: string };

/** The check, as a large modal (full screen on a phone). Opens when `subject` is set. */
export function CheckRecordDialog({
  subject,
  onClose,
}: {
  subject: CheckSubject | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={subject !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-dvh gap-0 overflow-y-auto p-0 sm:max-w-[1040px] max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none"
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
  const check = proof.data
    ? checkLocally({
        record: proof.data.record,
        privateDigest: proof.data.privateDigest,
        leafHash: proof.data.leafHash,
        anchor,
      })
    : null;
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

  // The picture's stages run one after another once the proof is here; Replay runs them again.
  const path = check?.path ?? [];
  const proofHashes = anchor && path.length > 1 ? anchor.proof : [];
  const joins = proofHashes.length;
  const steps = drawn(proofHashes).length;
  const [stage, setStage] = useState(0);
  const ready = outcome !== "loading";
  const { tree, record, compare, result: last } = stagesOf(steps);
  const settled = !!check || proof.isError;
  useEffect(() => {
    if (still || !settled || stage >= last || (stage === compare && !ready))
      return;
    const wait =
      stage === 0
        ? 120
        : stage === tree
          ? GROW_MS + 200
          : stage === record
            ? 1100
            : stage === compare
              ? 1300
              : 1500;
    const timer = window.setTimeout(() => setStage(stage + 1), wait);
    return () => window.clearTimeout(timer);
  }, [stage, steps, tree, record, compare, last, settled, ready, still]);
  const shown = still ? (ready ? last : 0) : stage;
  const done = shown >= last;
  const caption =
    !settled || shown < tree
      ? "Getting the record…"
      : shown === tree
        ? "Laying out the records written together"
        : shown === record
          ? "Making this record's fingerprint"
          : shown < compare
            ? shown === record + 1 && joins > 2
              ? `Joining it with ${joins - 1} neighbours, one after another`
              : shown === record + steps
                ? "Joining the last pair into the Merkle root"
                : "Joining it with its neighbour"
            : anchor
              ? "Comparing the Merkle root with the blockchain"
              : "Looking for its Merkle root";
  const result = done && outcome !== "loading" ? RESULT[outcome] : null;
  const pills: [string, "ok" | "bad" | "wait"][] = [
    ["Fingerprint", !check ? "wait" : check.leafMatches ? "ok" : "bad"],
    [
      "Merkle root",
      !anchor
        ? "wait"
        : check?.contractMatches && check.root === anchor.root.toLowerCase()
          ? "ok"
          : "bad",
    ],
    [
      "Blockchain",
      outcome === "verified"
        ? "ok"
        : outcome === "mismatch" || outcome === "offline"
          ? "bad"
          : "wait",
    ],
  ];

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-start gap-3 px-5 pt-5 pb-4 sm:px-7">
        <div className="mr-auto min-w-0">
          <DialogTitle className="font-heading text-3xl leading-none font-extrabold text-foreground uppercase">
            Check this record
          </DialogTitle>
          <DialogDescription className="mt-1.5 text-[13px] text-muted-foreground">
            {subject.line}
          </DialogDescription>
        </div>
        <DialogClose
          render={
            <Button
              variant="outline"
              size="icon"
              className="rounded-sm"
              aria-label="Close"
            />
          }
        >
          <XIcon aria-hidden="true" />
        </DialogClose>
      </div>

      <div
        className="calm-ground shrink-0"
        role="img"
        aria-label={
          result
            ? `${result.title}. ${result.body}`
            : "Checking the record against the blockchain"
        }
      >
        {[WIDE, TALL].map((frame) => (
          <div
            key={frame.w}
            className={
              frame.stacked
                ? "mx-auto max-w-[360px] px-2 sm:hidden"
                : "mx-auto max-w-[1000px] px-2 max-sm:hidden"
            }
          >
            <MerklePicture
              frame={frame}
              path={path}
              proof={proofHashes}
              leafCount={anchor?.leafCount ?? 1}
              leafIndex={anchor?.leafIndex ?? 0}
              chainRoot={chainRoot}
              outcome={outcome}
              stage={shown}
              still={still}
            />
          </div>
        ))}
      </div>

      <div
        className="flex flex-wrap items-center gap-x-7 gap-y-4 px-5 py-5 sm:px-7"
        aria-live="polite"
      >
        {/* Caption and answer share one spot, so one fades into the other without moving the row. */}
        <div className="mr-auto grid min-h-18 items-center *:[grid-area:1/1]">
          <span
            className={cn(
              "font-mono text-sm text-muted-foreground transition-opacity duration-150",
              result && "opacity-0",
            )}
            aria-hidden={!!result}
          >
            {caption}
          </span>
          {done && outcome !== "loading" && (
            <CheckResult outcome={outcome} still={still} />
          )}
        </div>
        <ol className="flex flex-wrap gap-2">
          {pills.map(([label, state]) => (
            <li
              key={label}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs transition-colors duration-700",
                !done || state === "wait"
                  ? "border-border text-muted-foreground"
                  : state === "ok"
                    ? "border-chart-2 text-chart-2"
                    : "border-destructive text-destructive",
              )}
            >
              <span aria-hidden="true">
                {!done || state === "wait" ? "·" : state === "ok" ? "✓" : "✕"}
              </span>
              {label}
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-border bg-card px-5 py-3.5 sm:px-7">
        <details className="mr-auto min-w-0 text-[13px] [&[open]]:basis-full">
          <summary className="cursor-pointer font-medium">
            Technical details
          </summary>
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
                  <dd className="break-all">
                    {anchor.proof.length
                      ? anchor.proof.map(shortHex).join(", ")
                      : "none"}
                  </dd>
                  <dt className="text-muted-foreground">Merkle root</dt>
                  <dd className="break-all">{check.root}</dd>
                  <dt className="text-muted-foreground">On the blockchain</dt>
                  <dd className="break-all">
                    {chainRoot ?? (chain.isError ? "not reached" : "…")}
                  </dd>
                  <dt className="text-muted-foreground">Group</dt>
                  <dd>
                    #{anchor.batchNumber} · {anchor.leafCount} records ·{" "}
                    {dateTimeFormat.format(new Date(anchor.anchoredAt))}
                  </dd>
                  <dt className="text-muted-foreground">Contract</dt>
                  <dd>
                    <a
                      href={addressUrl(anchor.contractAddress)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {shortHex(anchor.contractAddress)} ↗
                    </a>{" "}
                    · Sepolia
                  </dd>
                  {anchor.chainTxHash && (
                    <>
                      <dt className="text-muted-foreground">Transaction</dt>
                      <dd>
                        <a
                          href={txUrl(anchor.chainTxHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary underline-offset-4 hover:underline"
                        >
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
        {done &&
          (outcome === "offline" || outcome === "mismatch") &&
          anchor && (
            <a
              href={`${addressUrl(anchor.contractAddress)}#readContract`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center rounded-sm border border-border px-3 text-[13px] font-medium hover:bg-muted"
            >
              Check on Etherscan ↗
            </a>
          )}
        {!still && (
          <Button
            variant="outline"
            className="rounded-sm"
            onClick={() => setStage(0)}
            disabled={!done}
          >
            <RotateCcwIcon aria-hidden="true" />
            Replay
          </Button>
        )}
        <DialogClose render={<Button className="rounded-sm" />}>
          Done
        </DialogClose>
      </div>
    </div>
  );
}
