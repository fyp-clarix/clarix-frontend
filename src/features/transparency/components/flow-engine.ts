import {
  lightOf,
  placeGraph,
  routeOf,
  type FlowGraph,
  type FlowLink,
  type FlowNode,
  type Light,
  type RGB,
} from "../lib/flow-graph";
import { paintLight, paintLink, paintNode, rgba } from "../lib/flow-paint";
import type { LedgerEntry } from "../lib/ledger";

// The Flow view's animation: each public record is a light travelling its real path (lib/flow-graph), drawn by
// lib/flow-paint.

type Particle = {
  legs: FlowLink[];
  leg: number;
  t: number;
  speed: number;
  light: Light;
  now: boolean;
};
type Pulse = {
  x: number;
  y: number;
  from: number;
  age: number;
  rgb: RGB;
  big: boolean;
};

export class FlowEngine {
  nodes: FlowNode[] = [];
  hover: string | null = null;
  private links: FlowLink[] = [];
  private byId = new Map<string, FlowNode>();
  private parts: Particle[] = [];
  private pulses: Pulse[] = [];
  private lights: Record<Light, RGB> = { money: [0, 0, 0], aid: [0, 0, 0] };
  /** The links, drawn once and reused until one of them dims or lights up. */
  private readonly web =
    typeof document === "undefined" ? null : document.createElement("canvas");
  private stale = true;
  private W = 0;
  private H = 0;
  private frame = 0;
  private last = 0;
  private time = 0;
  private spawnAcc = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly ambient: () => LedgerEntry | null,
    private reduced: boolean,
  ) {}

  setReduced(reduced: boolean) {
    this.reduced = reduced;
  }

  /** New data, size or theme: take the graph and place every node. Lights already on their way carry on. */
  layout(
    graph: FlowGraph,
    W: number,
    H: number,
    compact: boolean,
    lights: Record<Light, RGB>,
  ) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const canvas of [this.canvas, this.web!]) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    placeGraph(graph, W, H, compact);
    for (const n of graph.nodes)
      n.heat = Math.max(n.base, this.byId.get(n.id)?.heat ?? 0);
    const parts = this.parts.flatMap((p) => {
      const legs = p.legs.map((leg) =>
        graph.links.find((l) => l.from === leg.from && l.to === leg.to),
      );
      return legs.every((l) => !!l) ? [{ ...p, legs: legs as FlowLink[] }] : [];
    });
    Object.assign(this, {
      W,
      H,
      lights,
      parts,
      nodes: graph.nodes,
      links: graph.links,
      pulses: [],
      stale: true,
    });
    this.byId = new Map(graph.nodes.map((n) => [n.id, n]));
  }

  /** Sends one entry's light along its route. A live entry is larger and lands harder. */
  fire(entry: LedgerEntry, now: boolean) {
    const stops = routeOf(entry);
    const legs = stops
      .slice(1)
      .map((to, i) =>
        this.links.find((l) => l.from === stops[i] && l.to === to),
      )
      .filter((l): l is FlowLink => !!l);
    if (legs.length)
      this.parts.push({
        legs,
        leg: 0,
        t: 0,
        speed: now ? 0.32 : 0.22 + Math.random() * 0.14,
        light: lightOf(entry),
        now,
      });
  }

  nearest(x: number, y: number): FlowNode | null {
    let best: FlowNode | null = null;
    let d = Infinity;
    for (const n of this.nodes) {
      const k = Math.hypot(n.x - x, n.y - y) - n.r;
      if (k < Math.min(d, 13)) {
        d = k;
        best = n;
      }
    }
    return best;
  }

  /** Whether a node is the hovered one or on one of its paths. */
  lit(id: string) {
    return (
      !this.hover ||
      this.hover === id ||
      this.links.some((l) => this.touches(l) && (l.from === id || l.to === id))
    );
  }

  start() {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private touches(l: FlowLink) {
    return !this.hover || l.from === this.hover || l.to === this.hover;
  }

  /** Eases parties and links towards lit or dimmed, and redraws the links only while they change. */
  private fade(dt: number) {
    const ease = (from: number, to: number) =>
      Math.abs(to - from) < 0.005
        ? to
        : from + (to - from) * (1 - Math.exp(-dt * 10));
    for (const n of this.nodes) n.on = ease(n.on, this.lit(n.id) ? 1 : 0.25);
    for (const l of this.links) {
      const on = ease(l.on, this.touches(l) ? 1 : 0.15);
      if (on !== l.on) this.stale = true;
      l.on = on;
    }
    const web = this.stale && this.web?.getContext("2d");
    if (!web) return;
    this.stale = false;
    web.clearRect(0, 0, this.W, this.H);
    for (const l of this.links)
      paintLink(web, l, this.byId.get(l.from)!.rgb, this.byId.get(l.to)!.rgb);
  }

  private tick = (ts: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    const dt = Math.min(0.05, Math.max(0, (ts - (this.last || ts)) / 1000));
    this.last = ts;
    if (!this.reduced) this.time += dt;
    this.fade(dt);
    ctx.clearRect(0, 0, this.W, this.H);
    if (this.web?.width && this.web.height)
      ctx.drawImage(this.web, 0, 0, this.W, this.H);
    ctx.globalCompositeOperation = "lighter";

    if (!this.reduced && document.visibilityState === "visible") {
      this.spawnAcc += dt;
      while (this.spawnAcc > 0.2) {
        this.spawnAcc -= 0.2;
        const entry = this.parts.length < 60 ? this.ambient() : null;
        if (entry) this.fire(entry, false);
      }
    }

    this.parts = this.parts.filter((p) => {
      p.t += dt * p.speed * (p.legs.length > 1 ? 1.3 : 1);
      if (p.t >= 1) {
        const end = this.byId.get(p.legs[p.leg].to)!;
        if (p.leg === p.legs.length - 1) {
          end.heat = Math.min(4, end.heat + (p.now ? 1.4 : 0.32));
          this.pulses.push({
            x: end.x,
            y: end.y,
            from: end.r,
            age: 0,
            rgb: this.lights[p.light],
            big: p.now,
          });
          return false;
        }
        end.heat += 0.08;
        p.leg += 1;
        p.t = 0;
      }
      const l = p.legs[p.leg];
      const progress = (p.leg + p.t) / p.legs.length;
      // Faint as it leaves, bright as it arrives.
      paintLight(
        ctx,
        l,
        p.t,
        this.lights[p.light],
        (1.7 + progress) * (p.now ? 1.6 : 1),
        (0.5 + 0.5 * progress) * l.on,
      );
      return true;
    });

    this.pulses = this.pulses.filter((q) => {
      q.age += dt / (q.big ? 1.4 : 0.9);
      if (q.age >= 1) return false;
      ctx.strokeStyle = rgba(q.rgb, (1 - q.age) * (q.big ? 1 : 0.7));
      ctx.lineWidth = q.big ? 2.5 : 1.6;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.from + q.age * (q.big ? 44 : 20), 0, Math.PI * 2);
      ctx.stroke();
      return true;
    });

    for (const n of this.nodes) {
      if (!this.reduced) n.heat += (n.base - n.heat) * (1 - Math.pow(0.6, dt));
      paintNode(ctx, n, this.time);
    }
  };
}
