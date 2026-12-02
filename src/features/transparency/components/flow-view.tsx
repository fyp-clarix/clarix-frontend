"use client";

import { TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import type { LedgerEntry } from "../lib/ledger";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { buildGraph, FlowEngine, type FlowNode, TIER_X, TIER_Y, toRGB } from "./flow-engine";

const TIERS = ["Donors", "Organizations", "Events"];
const trnsk = new Intl.NumberFormat("en-MY", { maximumFractionDigits: 2 });

function stats(n: FlowNode) {
  if (n.tier === 0) return [`${trnsk.format(n.money)} ${TOKEN_SYMBOL} donated`];
  if (n.tier === 1) return [n.moneyIn ? `${trnsk.format(n.moneyIn)} ${TOKEN_SYMBOL} received in donations` : null, n.aid ? `${n.aid} aid movements` : null].filter(Boolean) as string[];
  return [n.aidIn ? `${n.aidIn} aid movements received` : null, n.moneyIn ? `${trnsk.format(n.moneyIn)} ${TOKEN_SYMBOL} to members' requests` : null].filter(Boolean) as string[];
}
const pickable = (n: FlowNode) => n.tier === 1;

/**
 * The Flow view: a night panel in both themes (glow only reads on a dark ground) where each recorded transaction
 * travels as light from giver to event. Hovering a party dims the rest; choosing one opens it in the ledger.
 */
export function FlowView({ entries, onPick }: { entries: LedgerEntry[]; onPick: (name: string) => void }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FlowEngine | null>(null);
  const entriesRef = useRef(entries);
  const seen = useRef(new Set(entries.map((e) => e.key)));
  const reduced = useReducedMotion();
  const [nodes, setNodes] = useState<FlowNode[]>([]);
  const [compact, setCompact] = useState(false);
  const [tip, setTip] = useState<FlowNode | null>(null);
  const [lit, setLit] = useState<Set<string> | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    entriesRef.current = entries;
  });

  // One engine for the panel's life; it replays the ledger at random as ambient traffic.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new FlowEngine(canvas, () => {
      const list = entriesRef.current;
      return list.length ? list[Math.floor(Math.random() * list.length)] : null;
    }, false);
    engineRef.current = engine;
    engine.start();
    return () => engine.stop();
  }, []);

  useEffect(() => engineRef.current?.setReduced(reduced), [reduced]);

  // Rebuild the graph when the data or the panel's size changes.
  useLayoutEffect(() => {
    const box = boxRef.current;
    const engine = engineRef.current;
    if (!box || !engine) return;
    const relayout = () => {
      const W = box.clientWidth;
      const H = box.clientHeight;
      const isCompact = W < 640;
      const style = getComputedStyle(box);
      const order = [...new Set(entriesRef.current.flatMap((e) => (e.event ? [e.event.id] : [])))];
      const color = (eventId: string) => toRGB(style.getPropertyValue(`--event-${(order.indexOf(eventId) % 5) + 1}`));
      engine.layout(buildGraph(entriesRef.current, color), W, H, isCompact);
      setNodes([...engine.nodes]);
      setCompact(isCompact);
      setWidth(W);
    };
    relayout();
    const observer = new ResizeObserver(relayout);
    observer.observe(box);
    return () => observer.disconnect();
  }, [entries]);

  // A new ledger entry fires its own brighter light, so both views move together.
  useEffect(() => {
    for (const entry of entries) {
      if (seen.current.has(entry.key)) continue;
      seen.current.add(entry.key);
      engineRef.current?.fire(entry, true);
    }
  }, [entries]);

  const point = (event: PointerEvent) => {
    const r = boxRef.current!.getBoundingClientRect();
    return engineRef.current?.nearest(event.clientX - r.left, event.clientY - r.top) ?? null;
  };
  const show = (node: FlowNode | null) => {
    const engine = engineRef.current;
    if (engine) engine.hover = node?.id ?? null;
    setTip(node);
    setLit(node && engine ? new Set(engine.nodes.filter((n) => engine.lit(n.id)).map((n) => n.id)) : null);
  };
  const pick = (node: FlowNode) => {
    show(null);
    onPick(pickable(node) ? node.label : "");
  };

  const dim = (id: string) => !!lit && !lit.has(id);

  return (
    <div
      ref={boxRef}
      // The dark class gives this panel the dark-theme tokens in both themes.
      className="dark relative h-[34rem] overflow-hidden rounded-sm border border-border bg-[radial-gradient(120%_90%_at_82%_50%,#111820,#0a0e11_70%)] text-foreground sm:h-[31rem]"
      // Wide screens: grow with the organizations so each keeps about 44px of its own (the resize observer relayouts).
      style={compact ? undefined : { height: Math.max(496, 128 + nodes.filter((n) => n.tier === 1).length * 44) }}
      onPointerMove={(event) => {
        const node = point(event);
        if ((node?.id ?? null) !== (tip?.id ?? null)) show(node);
        event.currentTarget.style.cursor = node ? "pointer" : "default";
      }}
      onPointerLeave={() => show(null)}
      onClick={(event) => {
        const node = point(event as unknown as PointerEvent);
        if (node) pick(node);
      }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden="true" />

      <div aria-hidden="true">
        {TIERS.map((label, t) => (
          <span
            key={label}
            className="absolute font-mono text-[10.5px] tracking-[0.14em] text-muted-foreground uppercase"
            style={compact ? { left: 14, top: `calc(${TIER_Y[t] * 100}% - 46px)` } : { left: `${TIER_X[t] * 100}%`, top: 14, transform: "translateX(-50%)" }}
          >
            {label}
          </span>
        ))}
        {nodes.map((n) => (
          <span
            key={n.id}
            className={cn(
              "pointer-events-none absolute text-xs leading-tight whitespace-nowrap transition-opacity [text-shadow:0_1px_8px_#000]",
              dim(n.id) && "opacity-30",
              // Phones: a short tag above each dot. Wide: beside its own dot, vertically centred on it, so a name never
              // drifts toward the next dot.
              compact ? "-translate-x-1/2 -translate-y-[calc(100%+12px)] text-center" : "-translate-y-1/2",
              !compact && n.tier === 1 && "rounded-sm bg-[#0a0e11]/70 px-1.5 py-0.5",
              !compact && n.tier < 2 && "text-right",
            )}
            style={
              compact
                ? { left: n.x, top: n.y }
                : n.tier === 0 || n.tier === 1
                  ? { right: `calc(100% - ${n.x - 14}px)`, top: n.y }
                  : { left: n.x + 14, top: n.y }
            }
          >
            {compact ? n.short : n.label}
            {!compact && n.tier === 0 && <small className="block font-mono text-[10.5px] text-muted-foreground">{n.sub}</small>}
            {!compact && n.tier === 2 && n.sub && <small className="ml-1 font-mono text-[10.5px] text-muted-foreground">{n.sub}</small>}
          </span>
        ))}
      </div>

      {tip && (
        <div
          className="pointer-events-none absolute z-10 max-w-60 rounded-sm border border-border bg-background/90 px-2.5 py-2 text-xs leading-relaxed backdrop-blur-sm"
          style={{ left: Math.max(8, Math.min(width - 248, tip.x - 120)), top: tip.y > 120 ? tip.y - 16 : tip.y + 18, transform: tip.y > 120 ? "translateY(-100%)" : undefined }}
        >
          <b className="block text-[12.5px]">{tip.label}</b>
          {stats(tip).map((line) => (
            <span key={line} className="block text-muted-foreground">
              {line}
            </span>
          ))}
          {pickable(tip) && <span className="mt-0.5 block text-muted-foreground/80">Click to see these in the ledger</span>}
        </div>
      )}

      {/* A keyboard way in: focusing a party shows its totals, Enter opens it in the ledger. */}
      <div className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:top-9 focus-within:left-3.5 focus-within:z-20 focus-within:flex focus-within:max-w-[70%] focus-within:flex-wrap focus-within:gap-1" aria-label="Parties in the flow" role="group">
        {nodes.map((n) => (
          <button key={n.id} type="button" className="rounded-sm border border-border bg-card px-2 py-0.5 text-[11.5px]" onFocus={() => show(n)} onBlur={() => show(null)} onClick={() => pick(n)}>
            {n.label}
          </button>
        ))}
      </div>

      <div className="absolute bottom-3 left-3.5 flex flex-wrap gap-x-3.5 gap-y-1 text-[11.5px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[#8fbcec] shadow-[0_0_8px_#8fbcec]" aria-hidden="true" />
          Money ({TOKEN_SYMBOL})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[#9ad8ba] shadow-[0_0_8px_#9ad8ba]" aria-hidden="true" />
          Aid movement
        </span>
        <span>Each light is a donation or aid movement · brighter = more received · money stops at the wallet that received it</span>
      </div>
    </div>
  );
}
