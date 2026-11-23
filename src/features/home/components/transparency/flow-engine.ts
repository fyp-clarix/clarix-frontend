import type { LedgerEntry, LedgerParty } from "../../lib/ledger";

// The Flow view's drawing: each recorded transaction is a point of light travelling from who gave it to where it
// landed, faint as it leaves and bright as it arrives. Places keep a slowly fading glow, so where help has landed
// shines brightest. Money stops at the wallet that received it: a receipt does not show how it was spent.

type RGB = [number, number, number];
type Point = [number, number];

export type FlowNode = {
  id: string;
  tier: 0 | 1 | 2;
  label: string;
  short: string;
  sub: string;
  rgb: RGB;
  r: number;
  x: number;
  y: number;
  heat: number;
  base: number;
  money: number;
  moneyIn: number;
  aid: number;
  aidIn: number;
  eventId: string | null;
};

type FlowLink = { id: string; from: string; to: string; kind: "money" | "aid"; w: number; p0: Point; c1: Point; c2: Point; p3: Point };
type Particle = { legs: FlowLink[]; leg: number; t: number; speed: number; rgb: RGB; now: boolean; trail: Point[] };
type Pulse = { x: number; y: number; age: number; rgb: RGB; big: boolean };

export const MONEY_RGB: RGB = [143, 188, 236];
export const AID_RGB: RGB = [154, 216, 186];
const WHITE: RGB = [255, 250, 240];
const rgba = ([r, g, b]: RGB, a: number) => `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

/** Parses "#rrggbb" or "rgb(r, g, b)" into numbers; falls back to the aid colour. */
export function toRGB(css: string): RGB {
  const value = css.trim();
  if (/^#[0-9a-f]{6}$/i.test(value)) return [0, 2, 4].map((i) => Number.parseInt(value.slice(1 + i, 3 + i), 16)) as RGB;
  const parts = value.match(/\d+(\.\d+)?/g);
  return parts && parts.length >= 3 ? (parts.slice(0, 3).map(Number) as RGB) : AID_RGB;
}

const partyKey = (party: LedgerParty, eventId: string, compact: boolean) =>
  party.kind === "MEMBER" ? "members" : party.kind === "ORGANIZATION" ? `org:${party.id}` : compact ? `event:${eventId}` : `place:${party.id}`;

/** An entry's path as node-id pairs: giver → lead → place, or straight across. */
export function routeOf(entry: LedgerEntry, compact: boolean): [string, string][] {
  const from = partyKey(entry.from, entry.event.id, compact);
  const to = partyKey(entry.to, entry.event.id, compact);
  if (!entry.via) return [[from, to]];
  const via = partyKey(entry.via, entry.event.id, compact);
  return [
    [from, via],
    [via, to],
  ];
}

/** Nodes and links from the ledger. Organizations that only give their own stock sit with the givers. */
export function buildGraph(entries: LedgerEntry[], compact: boolean, eventRGB: (eventId: string) => RGB) {
  const nodes = new Map<string, FlowNode>();
  const links = new Map<string, FlowLink>();
  const coordinators = new Set<string>();
  for (const e of entries) {
    if (e.via?.kind === "ORGANIZATION") coordinators.add(e.via.id);
    if (e.kind === "DONATION" && e.to.kind === "ORGANIZATION") coordinators.add(e.to.id);
    if (!e.via && e.kind !== "DONATION" && e.from.kind === "ORGANIZATION") coordinators.add(e.from.id);
  }

  const node = (party: LedgerParty, event: LedgerEntry["event"]): FlowNode => {
    const id = partyKey(party, event.id, compact);
    const existing = nodes.get(id);
    if (existing) return existing;
    const blank = { x: 0, y: 0, heat: 0, base: 0, money: 0, moneyIn: 0, aid: 0, aidIn: 0 };
    let created: FlowNode;
    if (party.kind === "MEMBER") created = { ...blank, id, tier: 0, label: "Members", short: "Members", sub: "anonymous donors", rgb: MONEY_RGB, r: 7, eventId: null };
    else if (party.kind === "ORGANIZATION") {
      const lead = coordinators.has(party.id);
      const initials = party.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 3).toUpperCase();
      created = { ...blank, id, tier: lead ? 1 : 0, label: party.name, short: initials, sub: lead ? event.title : "own stock", rgb: lead ? eventRGB(event.id) : AID_RGB, r: lead ? 5.5 : 4.5, eventId: lead ? event.id : null };
    } else if (compact) created = { ...blank, id, tier: 2, label: event.title, short: event.title.split(" ")[0], sub: "places", rgb: eventRGB(event.id), r: 4.5, eventId: event.id };
    else created = { ...blank, id, tier: 2, label: party.name, short: party.area ?? party.name, sub: party.area ?? "", rgb: eventRGB(event.id), r: 3.6, eventId: event.id };
    nodes.set(id, created);
    return created;
  };

  for (const e of entries) {
    const parties = [e.from, ...(e.via ? [e.via] : []), e.to];
    parties.forEach((p) => node(p, e.event));
    for (const [a, b] of routeOf(e, compact)) {
      const id = `${a}>${b}`;
      const kind = e.kind === "DONATION" ? "money" : "aid";
      const link = links.get(id) ?? { id, from: a, to: b, kind, w: 0, p0: [0, 0], c1: [0, 0], c2: [0, 0], p3: [0, 0] };
      link.w += 1;
      links.set(id, link);
      const amount = e.amount ? Number(e.amount) : 0;
      if (kind === "money") {
        nodes.get(a)!.money += amount;
        nodes.get(b)!.moneyIn += amount;
      } else {
        nodes.get(a)!.aid += 1;
        nodes.get(b)!.aidIn += 1;
      }
    }
  }
  // Link width grows slowly with traffic; places start warm in proportion to what they received.
  for (const link of links.values()) link.w = 1 + Math.log2(link.w);
  for (const n of nodes.values()) {
    const received = [...links.values()].filter((l) => l.to === n.id).reduce((a, l) => a + l.w, 0);
    n.base = n.tier === 2 ? 0.25 + Math.min(1.2, received / 6) : 0.35;
    n.heat = n.base;
  }
  return { nodes: [...nodes.values()], links: [...links.values()] };
}

const spread = (n: number, a: number, b: number) => (n === 1 ? [(a + b) / 2] : Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1)));
const bez = (l: FlowLink, t: number): Point => {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * l.p0[k] + 3 * u * u * t * l.c1[k] + 3 * u * t * t * l.c2[k] + t * t * t * l.p3[k]) as Point;
};

export const TIER_X = [0.17, 0.43, 0.64];
export const TIER_Y = [0.14, 0.44, 0.72];

export class FlowEngine {
  nodes: FlowNode[] = [];
  links: FlowLink[] = [];
  private byId = new Map<string, FlowNode>();
  private parts: Particle[] = [];
  private pulses: Pulse[] = [];
  private W = 0;
  private H = 0;
  private frame = 0;
  private last = 0;
  private spawnAcc = 0;
  hover: string | null = null;
  compact = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private ambient: () => LedgerEntry | null,
    private reduced: boolean,
  ) {}

  setReduced(reduced: boolean) {
    this.reduced = reduced;
  }

  setAmbient(source: () => LedgerEntry | null) {
    this.ambient = source;
  }

  /** New data or a new size: rebuild the graph and place every node. Keeps travelling particles only if the graph is unchanged. */
  layout(graph: { nodes: FlowNode[]; links: FlowLink[] }, W: number, H: number, compact: boolean) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = W * dpr;
    this.canvas.height = H * dpr;
    this.canvas.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
    const heat = new Map(this.nodes.map((n) => [n.id, n.heat]));
    Object.assign(this, { W, H, compact, nodes: graph.nodes, links: graph.links });
    this.byId = new Map(graph.nodes.map((n) => [n.id, n]));
    for (const n of graph.nodes) n.heat = Math.max(n.base, heat.get(n.id) ?? 0);
    this.parts = [];

    const tiers = [0, 1, 2].map((t) => graph.nodes.filter((n) => n.tier === t).sort((a, b) => (a.eventId ?? "").localeCompare(b.eventId ?? "") || a.label.localeCompare(b.label)));
    if (!compact) {
      tiers.forEach((list, t) => {
        // Places keep a little air between events so their colours read as groups.
        let u = 0;
        const units = list.map((n, i) => {
          if (i && t === 2 && list[i - 1].eventId !== n.eventId) u += 0.8;
          return u++;
        });
        const top = t === 2 ? 60 : H * 0.22;
        const bottom = t === 2 ? H - 70 : H * 0.74;
        const span = Math.max(1, u - 1);
        list.forEach((n, i) => {
          n.x = W * TIER_X[t];
          n.y = list.length === 1 ? (top + bottom) / 2 : top + ((bottom - top) * units[i]) / span;
        });
      });
    } else {
      tiers.forEach((list, t) => spread(list.length, 34, W - 34).forEach((x, i) => Object.assign(list[i], { x, y: H * TIER_Y[t] })));
    }
    for (const l of this.links) {
      const a = this.byId.get(l.from)!;
      const b = this.byId.get(l.to)!;
      l.p0 = [a.x, a.y];
      l.p3 = [b.x, b.y];
      if (!compact) {
        const dx = (b.x - a.x) * 0.5;
        l.c1 = [a.x + dx, a.y];
        l.c2 = [b.x - dx, b.y];
      } else {
        const dy = (b.y - a.y) * 0.5;
        l.c1 = [a.x, a.y + dy];
        l.c2 = [b.x, b.y - dy];
      }
    }
  }

  /** Sends one entry's light along its route. A live entry is brighter and leaves a short trail. */
  fire(entry: LedgerEntry, now: boolean) {
    const legs = routeOf(entry, this.compact).map(([a, b]) => this.links.find((l) => l.from === a && l.to === b)).filter((l): l is FlowLink => !!l);
    if (!legs.length) return;
    this.parts.push({ legs, leg: 0, t: 0, speed: now ? 0.32 : 0.22 + Math.random() * 0.16, rgb: legs[0].kind === "money" ? MONEY_RGB : AID_RGB, now, trail: [] });
  }

  nearest(x: number, y: number): FlowNode | null {
    let best: FlowNode | null = null;
    let d = 22;
    for (const n of this.nodes) {
      const k = Math.hypot(n.x - x, n.y - y);
      if (k < d) {
        d = k;
        best = n;
      }
    }
    return best;
  }

  /** Whether a node is the hovered one or on one of its paths. */
  lit(id: string) {
    return !this.hover || this.hover === id || this.links.some((l) => this.touches(l) && (l.from === id || l.to === id));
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

  private tick = (ts: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    const dt = Math.min(0.05, (ts - (this.last || ts)) / 1000);
    this.last = ts;
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.globalCompositeOperation = "lighter";

    for (const l of this.links) {
      const on = this.touches(l) ? 1 : 0.15;
      const c = l.kind === "money" ? MONEY_RGB : AID_RGB;
      const g = ctx.createLinearGradient(l.p0[0], l.p0[1], l.p3[0], l.p3[1]);
      g.addColorStop(0, rgba(c, 0.02 * on));
      g.addColorStop(0.7, rgba(c, 0.12 * on));
      g.addColorStop(1, rgba(c, 0.34 * on));
      ctx.beginPath();
      ctx.moveTo(...l.p0);
      ctx.bezierCurveTo(...l.c1, ...l.c2, ...l.p3);
      ctx.strokeStyle = g;
      ctx.lineWidth = 0.8 + l.w * 1.1;
      ctx.stroke();
      ctx.lineWidth = 3 + l.w * 3;
      ctx.strokeStyle = rgba(c, 0.025 * on);
      ctx.stroke();
    }

    if (!this.reduced && document.visibilityState === "visible") {
      this.spawnAcc += dt;
      while (this.spawnAcc > 0.16) {
        this.spawnAcc -= 0.16;
        const entry = this.parts.length < 90 ? this.ambient() : null;
        if (entry) this.fire(entry, false);
      }
    }

    this.parts = this.parts.filter((p) => {
      p.t += dt * p.speed * (p.legs.length > 1 ? 1.3 : 1);
      if (p.t >= 1) {
        const end = this.byId.get(p.legs[p.leg].to)!;
        if (p.leg < p.legs.length - 1) {
          end.heat += 0.08;
          p.leg += 1;
          p.t = 0;
        } else {
          end.heat = Math.min(4, end.heat + (p.now ? 1.4 : 0.32));
          this.pulses.push({ x: end.x, y: end.y, age: 0, rgb: p.rgb, big: p.now });
          return false;
        }
      }
      const l = p.legs[p.leg];
      const pos = bez(l, p.t);
      const progress = (p.leg + p.t) / p.legs.length;
      const on = this.touches(l) ? 1 : 0.12;
      const a = (0.18 + 0.82 * Math.pow(progress, 1.6)) * on;
      const r = (1 + 2.4 * progress) * (p.now ? 1.7 : 1);
      if (p.now) {
        p.trail.push(pos);
        if (p.trail.length > 16) p.trail.shift();
        ctx.beginPath();
        p.trail.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
        ctx.strokeStyle = rgba(p.rgb, 0.45 * on);
        ctx.lineWidth = r * 0.9;
        ctx.lineCap = "round";
        ctx.stroke();
      }
      const halo = ctx.createRadialGradient(pos[0], pos[1], 0, pos[0], pos[1], r * 7);
      halo.addColorStop(0, rgba(p.rgb, a * 0.5));
      halo.addColorStop(1, rgba(p.rgb, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(pos[0], pos[1], r * 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(WHITE, a * 0.9);
      ctx.beginPath();
      ctx.arc(pos[0], pos[1], r * 0.7, 0, Math.PI * 2);
      ctx.fill();
      return true;
    });

    this.pulses = this.pulses.filter((q) => {
      q.age += dt / (q.big ? 1.4 : 0.9);
      if (q.age >= 1) return false;
      ctx.strokeStyle = rgba(q.rgb, (1 - q.age) * (q.big ? 0.8 : 0.4));
      ctx.lineWidth = q.big ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(q.x, q.y, 4 + q.age * (q.big ? 46 : 22), 0, Math.PI * 2);
      ctx.stroke();
      return true;
    });

    for (const n of this.nodes) {
      if (!this.reduced) n.heat += (n.base - n.heat) * (1 - Math.pow(0.6, dt));
      const on = this.lit(n.id) ? 1 : 0.2;
      const h = Math.min(2.6, n.heat);
      const R = n.r * 2.4 + h * 11;
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, R);
      g.addColorStop(0, rgba(n.rgb, (0.32 + h * 0.16) * on));
      g.addColorStop(0.35, rgba(n.rgb, (0.1 + h * 0.06) * on));
      g.addColorStop(1, rgba(n.rgb, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(n.x, n.y, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(n.tier === 2 ? WHITE : n.rgb, (0.55 + Math.min(0.45, h * 0.2)) * on);
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  };
}
