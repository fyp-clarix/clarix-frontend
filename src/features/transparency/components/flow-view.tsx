"use client";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { plural } from "@/lib/quantity";
import { TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import {
  HandHeartIcon,
  LandmarkIcon,
  TruckIcon,
  UserRoundIcon,
  type LucideIcon,
} from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import {
  buildGraph,
  flowHeight,
  type FlowKind,
  type FlowNode,
} from "../lib/flow-graph";
import { toRGB } from "../lib/flow-paint";
import type { LedgerEntry } from "../lib/ledger";
import { FlowEngine } from "./flow-engine";

const ICON: Partial<Record<FlowKind, LucideIcon>> = {
  donors: HandHeartIcon,
  member: UserRoundIcon,
  missions: TruckIcon,
  payout: LandmarkIcon,
};
const LEGEND = [
  [
    "money",
    "Money",
    "from donors straight to a recipient's wallet, then to their bank account",
  ],
  ["aid", "Aid", "from an organization, through volunteers, to an event"],
] as const;
const amount = new Intl.NumberFormat("en-MY", { maximumFractionDigits: 2 });
const usdc = (value: number, verb: string) =>
  value ? `${amount.format(value)} ${TOKEN_SYMBOL} ${verb}` : null;

function stats(n: FlowNode) {
  const lines = [
    usdc(n.donated, n.kind === "donors" ? "donated" : "received"),
    usdc(n.cashedOut, "cashed out"),
    n.committed ? `${plural(n.committed, "commitment")} accepted` : null,
    n.delivered ? `${plural(n.delivered, "mission")} completed` : null,
  ].filter(Boolean);
  return lines.length ? lines : ["Nothing yet"];
}

/** A name sits under its node; on phones the outer columns hold to the edges so they stay inside the panel. */
function nameStyle(
  n: FlowNode,
  width: number,
  compact: boolean,
): CSSProperties {
  const top =
    n.y + n.r + (n.kind === "donors" || n.kind === "missions" ? 14 : 5);
  if (compact && n.x < width * 0.2) return { top, left: 8, maxWidth: "24%" };
  if (compact && n.x > width * 0.8)
    return { top, right: 8, textAlign: "right", maxWidth: "26%" };
  return {
    top,
    left: n.x,
    transform: "translateX(-50%)",
    textAlign: "center",
    maxWidth: compact ? "28%" : "21%",
  };
}

/**
 * The Flow view: one diagram of where money and aid really go, each public record a white light on its own path. Follows
 * the site's theme (`--flow-*` in globals.css). Hovering a party dims the rest; choosing one opens it in the ledger.
 */
export function FlowView({
  entries,
  onPick,
}: {
  entries: LedgerEntry[];
  onPick: (name: string) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FlowEngine | null>(null);
  const entriesRef = useRef(entries);
  const seen = useRef(new Set(entries.map((e) => e.key)));
  const reduced = useReducedMotion();
  const [nodes, setNodes] = useState<FlowNode[]>([]);
  const [width, setWidth] = useState(0);
  const [tip, setTip] = useState<FlowNode | null>(null);
  const [lit, setLit] = useState<Set<string> | null>(null);
  const compact = width < 640;
  const height = useMemo(() => {
    const none = toRGB("");
    return flowHeight(
      buildGraph(entries, {
        donors: none,
        member: none,
        organization: none,
        missions: none,
        payout: none,
        event: () => none,
      }).nodes,
      compact,
    );
  }, [entries, compact]);

  useEffect(() => {
    entriesRef.current = entries;
  });

  // One engine for the panel's life; it replays the ledger at random as ambient traffic.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new FlowEngine(
      canvas,
      () => {
        const list = entriesRef.current;
        return list.length
          ? list[Math.floor(Math.random() * list.length)]
          : null;
      },
      false,
    );
    engineRef.current = engine;
    engine.start();
    return () => engine.stop();
  }, []);

  useEffect(() => engineRef.current?.setReduced(reduced), [reduced]);

  // Rebuild the graph when the data, the panel's size or the theme (the class on <html>) changes.
  useLayoutEffect(() => {
    const box = boxRef.current;
    const engine = engineRef.current;
    if (!box || !engine) return;
    const relayout = () => {
      const W = box.clientWidth;
      const style = getComputedStyle(box);
      const color = (name: string) => toRGB(style.getPropertyValue(name));
      const order = [
        ...new Set(entries.flatMap((e) => (e.event ? [e.event.id] : []))),
      ];
      const graph = buildGraph(entries, {
        donors: color("--flow-donors"),
        member: color("--flow-member"),
        organization: color("--flow-organization"),
        missions: color("--flow-missions"),
        payout: color("--flow-payout"),
        event: (id) => color(`--flow-event-${(order.indexOf(id) % 5) + 1}`),
      });
      engine.layout(graph, W, box.clientHeight, W < 640, {
        money: color("--flow-money"),
        aid: color("--flow-aid"),
      });
      setNodes([...engine.nodes]);
      setWidth(W);
    };
    relayout();
    const size = new ResizeObserver(relayout);
    size.observe(box);
    const theme = new MutationObserver(relayout);
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => {
      size.disconnect();
      theme.disconnect();
    };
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
    return (
      engineRef.current?.nearest(
        event.clientX - r.left,
        event.clientY - r.top,
      ) ?? null
    );
  };
  const show = (node: FlowNode | null) => {
    const engine = engineRef.current;
    if (engine) engine.hover = node?.id ?? null;
    setTip(node);
    setLit(
      node && engine
        ? new Set(engine.nodes.filter((n) => engine.lit(n.id)).map((n) => n.id))
        : null,
    );
  };
  const pick = (node: FlowNode) => {
    show(null);
    onPick(
      node.kind === "organization" && node.id !== "org:" ? node.label : "",
    );
  };

  return (
    <div className="grid gap-3">
      <div
        ref={boxRef}
        className="relative overflow-hidden rounded-sm calm-ground text-(--flow-text)"
        style={{ height }}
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
        <canvas
          ref={canvasRef}
          className="absolute inset-0 size-full"
          aria-hidden="true"
        />

        <div aria-hidden="true">
          {nodes.map((n) => {
            const Icon = ICON[n.kind];
            const faded = lit && !lit.has(n.id);
            return (
              <div
                key={n.id}
                className={cn(
                  "pointer-events-none transition-opacity",
                  faded && "opacity-30",
                )}
              >
                {Icon && (
                  <Icon
                    className="absolute -translate-1/2 text-(--flow-icon)"
                    style={{ left: n.x, top: n.y, width: n.r, height: n.r }}
                    strokeWidth={2}
                  />
                )}
                <span
                  className={cn(
                    "absolute truncate px-0.5 text-xs leading-tight [text-shadow:0_0_3px_var(--flow-ground),0_0_3px_var(--flow-ground),0_0_5px_var(--flow-ground)]",
                    n.kind !== "organization" && "font-semibold",
                  )}
                  style={nameStyle(n, width, compact)}
                >
                  {compact && n.kind === "missions" ? "Missions" : n.label}
                  {n.sub && !compact && (
                    <small className="block font-normal opacity-75">
                      {n.sub}
                    </small>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        {tip && (
          <div
            className="pointer-events-none absolute z-10 w-max max-w-60 rounded-sm border border-border bg-popover px-2.5 text-popover-foreground py-2 text-xs leading-relaxed shadow-md"
            style={{
              left: Math.max(8, Math.min(width - 248, tip.x - 120)),
              top: tip.y > 120 ? tip.y - 16 : tip.y + 30,
              transform: tip.y > 120 ? "translateY(-100%)" : undefined,
            }}
          >
            <b className="block text-[12.5px]">{tip.label}</b>
            {stats(tip).map((line) => (
              <span key={line} className="block text-muted-foreground">
                {line}
              </span>
            ))}
            {tip.kind === "organization" && tip.id !== "org:" && (
              <span className="mt-0.5 block text-muted-foreground">
                Click to see these in the ledger
              </span>
            )}
          </div>
        )}

        {/* A keyboard way in: focusing a party shows its totals, Enter opens it in the ledger. */}
        <div
          className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:top-9 focus-within:left-3.5 focus-within:z-20 focus-within:flex focus-within:max-w-[70%] focus-within:flex-wrap focus-within:gap-1"
          aria-label="Parties in the flow"
          role="group"
        >
          {nodes.map((n) => (
            <button
              key={n.id}
              type="button"
              className="rounded-sm border border-border bg-card px-2 py-0.5 text-[11.5px] text-foreground"
              onFocus={() => show(n)}
              onBlur={() => show(null)}
              onClick={() => pick(n)}
            >
              {n.label}
            </button>
          ))}
        </div>
      </div>
      <ul
        className="flex flex-wrap gap-x-7 gap-y-1.5 text-xs text-muted-foreground"
        aria-label="Each light is one public record"
      >
        {LEGEND.map(([light, name, says]) => (
          <li key={light} className="flex items-center gap-2">
            <span
              className="grid size-5 shrink-0 place-items-center rounded-full bg-(--flow-ground)"
              aria-hidden="true"
            >
              <span
                className="size-1.5 rounded-full bg-white"
                style={{
                  boxShadow: `0 0 0 1.5px var(--flow-${light}), 0 0 5px 2px var(--flow-${light})`,
                }}
              />
            </span>
            <span>
              <b className="font-semibold text-foreground">{name}</b> {says}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
