import { shortHex } from "@/lib/etherscan";
import { useMemo } from "react";
import {
  drawn,
  merkleLayout,
  type Frame,
  type TreeNode,
} from "../lib/merkle-layout";
import { MerkleBranch, MerkleNode, tint } from "./merkle-node";

export type Outcome =
  "loading" | "verified" | "mismatch" | "pending" | "offline" | "unavailable";

export const WIDE: Frame = { w: 1000, h: 440, stacked: false };
export const TALL: Frame = { w: 340, h: 500, stacked: true };

/** How long the tree takes to grow before the check begins. */
export const GROW_MS = 1500;
/** The check's stages: the tree grows, the record is hashed, one stage per join, the blockchain, the result. */
export const stagesOf = (steps: number) => ({
  tree: 1,
  record: 2,
  compare: steps + 3,
  result: steps + 4,
});

const MONO = "var(--font-plex-mono), monospace";

function Label({
  x,
  y,
  shown,
  strong,
  children,
}: {
  x: number;
  y: number;
  shown: boolean;
  strong?: boolean;
  children: string;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      fill={strong ? "var(--flow-text)" : "var(--proof-mute)"}
      fontFamily={strong ? undefined : MONO}
      fontSize={strong ? 13 : 11}
      fontWeight={strong ? 600 : 400}
      style={{ opacity: shown ? 1 : 0, transition: "opacity 400ms ease" }}
    >
      {children}
    </text>
  );
}

/**
 * The Merkle check as it is really done, on the group's own tree. The record is joined with its neighbour into the
 * circle above, up to the Merkle root (three layers at most), which is then compared with the blockchain's copy.
 */
export function MerklePicture({
  frame,
  path,
  proof,
  leafCount,
  leafIndex,
  chainRoot,
  outcome,
  stage,
  still,
}: {
  frame: Frame;
  path: string[];
  proof: string[];
  leafCount: number;
  leafIndex: number;
  chainRoot: string | null;
  outcome: Outcome;
  stage: number;
  still: boolean;
}) {
  const { nodes, chain } = useMemo(
    () => merkleLayout({ leafCount, leafIndex, steps: proof.length }, frame),
    [leafCount, leafIndex, proof.length, frame],
  );
  const steps = drawn(proof).length;
  const skipped = proof.length - steps;
  const at = new Map(nodes.map((n) => [n.id, n]));
  const root = nodes[0];
  const record = nodes.find((n) => n.role === "path" && n.step === 0)!;
  const stages = stagesOf(steps);
  const comparing = stage >= stages.compare;
  const done = stage >= stages.result;
  const waiting = outcome === "pending" || outcome === "unavailable";
  const verdict =
    done && outcome === "verified"
      ? "var(--proof-ok)"
      : done && outcome === "mismatch"
        ? "var(--proof-bad)"
        : null;

  // The record's colour shades into the root's on the way up; the result then washes up the same path.
  const shade = (step: number) =>
    verdict ??
    `color-mix(in oklab, var(--proof-root) ${Math.round((step / Math.max(1, steps)) * 100)}%, var(--proof-record))`;
  const colorOf = (n: TreeNode) =>
    n.role === "path" ? shade(n.step) : "var(--proof-neighbour)";
  const litAt = (n: TreeNode) =>
    stages.record + n.step + (n.role === "neighbour" ? 1 : 0);
  // While a pair is being joined, both of its circles breathe.
  const checking = (n: TreeNode) =>
    !done &&
    n.role !== "other" &&
    (comparing
      ? n === root
      : stage >= stages.record &&
        (stage === litAt(n) ||
          (n.role === "path" && n.step < steps && stage === litAt(n) + 1)));
  const wave = (step: number) => (verdict ? step * 110 : 0);

  const side = {
    x1: root.x + root.r + 6,
    y1: root.y,
    x2: chain.x - chain.r - 6,
    y2: chain.y,
  };
  const beam = frame.stacked
    ? {
        x1: root.x,
        y1: root.y - root.r - 44,
        x2: chain.x,
        y2: chain.y + chain.r + 5,
      }
    : side;
  const sign = !done
    ? ""
    : outcome === "verified"
      ? "="
      : outcome === "mismatch"
        ? "≠"
        : outcome === "pending"
          ? "…"
          : "?";
  const shown = stage >= stages.tree;

  return (
    <svg
      viewBox={`0 0 ${frame.w} ${frame.h}`}
      className="relative h-auto w-full"
      aria-hidden="true"
    >
      {nodes.map((n) => {
        const parent = n.parent && at.get(n.parent);
        if (!parent) return null;
        const lit = n.role !== "other" && stage >= stages.record + n.step + 1;
        return (
          <MerkleBranch
            key={n.id}
            from={n}
            to={parent}
            color={colorOf(n)}
            shown={shown}
            lit={lit}
            appear={n.order * GROW_MS * 0.7 + 160}
            delay={wave(n.step)}
            still={still}
            strong={n.role === "path"}
          />
        );
      })}
      {!waiting && (
        <line
          {...beam}
          stroke={tint(verdict ?? "var(--proof-chain)")}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeDasharray={done && outcome === "offline" ? "2 10" : "6 6"}
          className={
            comparing && !done && !still
              ? "motion-safe:animate-[check-beam_700ms_linear_infinite]"
              : undefined
          }
          style={{
            opacity: comparing ? 1 : 0,
            transition: "opacity 400ms ease, stroke 600ms ease",
          }}
        />
      )}
      <text
        x={(beam.x1 + beam.x2) / 2 + (frame.stacked ? 22 : 0)}
        y={(beam.y1 + beam.y2) / 2 + (frame.stacked ? 9 : -13)}
        textAnchor="middle"
        fill="var(--flow-text)"
        fontFamily={MONO}
        fontSize={30}
        fontWeight={700}
      >
        {sign}
      </text>

      {nodes.map((n) => (
        <MerkleNode
          key={n.id}
          {...{ x: n.x, y: n.y, r: n.r, still, shown }}
          known={n.role !== "other" && path.length > 0}
          color={colorOf(n)}
          lit={stage >= litAt(n)}
          checking={checking(n)}
          appear={n.order * GROW_MS * 0.7}
          // A joined circle fills once both lights have reached it.
          delay={
            verdict ? wave(n.step) : n.role === "path" && n.step > 0 ? 520 : 0
          }
        />
      ))}
      <MerkleNode
        {...chain}
        known={!!chainRoot}
        color={verdict ?? "var(--proof-chain)"}
        shown={shown}
        lit={comparing}
        checking={comparing && !done}
        appear={GROW_MS * 0.8}
        delay={verdict ? wave(steps + 1) : 200}
        still={still}
        dashed={waiting}
      />

      <Label x={chain.x} y={chain.y - chain.r - 28} shown={shown} strong>
        {outcome === "pending" ? "Next root" : "On the blockchain"}
      </Label>
      {chainRoot && (
        <Label x={chain.x} y={chain.y - chain.r - 12} shown={comparing}>
          {shortHex(chainRoot)}
        </Label>
      )}
      {steps > 0 && (
        <>
          <Label x={root.x} y={root.y - root.r - 28} shown={shown} strong>
            Merkle root
          </Label>
          <Label x={root.x} y={root.y - root.r - 12} shown={comparing}>
            {shortHex(path[path.length - 1])}
          </Label>
        </>
      )}
      <Label x={record.x} y={record.y + record.r + 20} shown={shown} strong>
        {steps || waiting ? "This record" : "This record is the root"}
      </Label>
      {skipped > 0 && (
        <Label
          x={record.x}
          y={record.y + record.r + 37}
          shown={shown}
        >{`+${skipped} more ${skipped === 1 ? "join" : "joins"}`}</Label>
      )}
    </svg>
  );
}
