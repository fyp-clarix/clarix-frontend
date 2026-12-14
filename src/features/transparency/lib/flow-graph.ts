import type { LedgerEntry, LedgerParty } from "./ledger";

// What the Flow draws, as Clarix really works. Organizations sit in the middle, and the two kinds of light never mix:
//   Money: a donor gives straight to the recipient's wallet (an organization's or a member's); the recipient cashes out.
//   Aid:   an organization commits stock or a service, volunteers take it on, and a completed mission reaches its event.
// Each light is one public record. A commitment's light stops at the missions; a completed mission's goes all the way.

export type RGB = [number, number, number];
export type Point = [number, number];
export type FlowKind =
  "donors" | "member" | "organization" | "missions" | "payout" | "event";
export type Light = "money" | "aid";

export type FlowNode = {
  id: string;
  kind: FlowKind;
  label: string;
  sub: string;
  rgb: RGB;
  r: number;
  x: number;
  y: number;
  heat: number;
  base: number;
  /** How lit it is, eased towards 1 or dimmed while another party is hovered. */
  on: number;
  donated: number;
  cashedOut: number;
  committed: number;
  delivered: number;
};

export type FlowLink = {
  from: string;
  to: string;
  records: number;
  on: number;
  p0: Point;
  c1: Point;
  c2: Point;
  p3: Point;
};
export type FlowGraph = { nodes: FlowNode[]; links: FlowLink[] };
export type FlowColors = Record<Exclude<FlowKind, "event">, RGB> & {
  event: (eventId: string) => RGB;
};

const COLUMN: Record<FlowKind, 0 | 1 | 2 | 3> = {
  donors: 0,
  member: 1,
  organization: 1,
  missions: 2,
  payout: 3,
  event: 3,
};
const RADIUS: Record<FlowKind, number> = {
  donors: 22,
  member: 13,
  organization: 8,
  missions: 24,
  payout: 17,
  event: 11,
};

const keyOf = (party: LedgerParty) =>
  party.kind === "ORGANIZATION" ? `org:${party.id}` : "member";
export const lightOf = (entry: LedgerEntry): Light =>
  entry.kind === "DONATION" || entry.kind === "CASH_OUT" ? "money" : "aid";

/** The nodes an entry's light visits, in order. Empty when it isn't drawn: a payout that failed, or aid with no event. */
export function routeOf(entry: LedgerEntry): string[] {
  switch (entry.kind) {
    case "DONATION":
      return ["donors", keyOf(entry.to)];
    case "CASH_OUT":
      return entry.status.tone === "failed" || entry.status.tone === "neutral"
        ? []
        : [keyOf(entry.from), "payout"];
    case "ASSIGNMENT_ACCEPTED":
      return entry.event ? [keyOf(entry.from), "missions"] : [];
    case "MISSION_COMPLETED":
      return entry.event
        ? [keyOf(entry.from), "missions", `event:${entry.event.id}`]
        : [];
  }
}

export function buildGraph(
  entries: LedgerEntry[],
  colors: FlowColors,
): FlowGraph {
  const nodes = new Map<string, FlowNode>();
  const links = new Map<string, FlowLink>();

  const node = (
    id: string,
    kind: FlowKind,
    label: string,
    rgb: RGB,
    sub = "",
  ) => {
    const existing = nodes.get(id);
    if (existing) return existing;
    const created: FlowNode = {
      id,
      kind,
      label,
      sub,
      rgb,
      r: RADIUS[kind],
      x: 0,
      y: 0,
      heat: 0,
      base: 0.35,
      on: 1,
      donated: 0,
      cashedOut: 0,
      committed: 0,
      delivered: 0,
    };
    nodes.set(id, created);
    return created;
  };
  // A link with no records is a path that exists but nothing has taken yet: drawn faint, with no light.
  const link = (from: FlowNode, to: FlowNode, records: number) => {
    const id = `${from.id}>${to.id}`;
    const l = links.get(id) ?? {
      from: from.id,
      to: to.id,
      records: 0,
      on: 1,
      p0: [0, 0],
      c1: [0, 0],
      c2: [0, 0],
      p3: [0, 0],
    };
    l.records += records;
    links.set(id, l);
  };
  const party = (p: LedgerParty) =>
    p.kind === "ORGANIZATION"
      ? node(keyOf(p), "organization", p.name, colors.organization)
      : node(keyOf(p), "member", "Members", colors.member, "never named");

  for (const e of entries) {
    if (!routeOf(e).length) continue;
    if (lightOf(e) === "money") {
      const amount = Number(e.amount ?? 0);
      const out = e.kind === "CASH_OUT";
      const recipient = party(out ? e.from : e.to);
      const payout = node("payout", "payout", "Bank accounts", colors.payout);
      recipient[out ? "cashedOut" : "donated"] += amount;
      link(recipient, payout, out ? 1 : 0);
      if (out) {
        payout.cashedOut += amount;
      } else {
        const donors = node(
          "donors",
          "donors",
          "Donors",
          colors.donors,
          "never named",
        );
        donors.donated += amount;
        link(donors, recipient, 1);
      }
      continue;
    }
    const done = e.kind === "MISSION_COMPLETED";
    const giver = party(e.from);
    const missions = node(
      "missions",
      "missions",
      "Volunteer missions",
      colors.missions,
    );
    const place = node(
      `event:${e.event!.id}`,
      "event",
      e.event!.title,
      colors.event(e.event!.id),
    );
    for (const n of [giver, missions, place])
      n[done ? "delivered" : "committed"] += 1;
    link(giver, missions, 1);
    link(missions, place, done ? 1 : 0);
  }

  // An event starts warm in proportion to what reached it.
  for (const n of nodes.values()) {
    if (n.kind === "event") n.base = 0.2 + Math.min(1.2, n.delivered / 6);
    n.heat = n.base;
  }
  return { nodes: [...nodes.values()], links: [...links.values()] };
}

const inColumn = (nodes: FlowNode[], column: number) =>
  nodes
    .filter((n) => COLUMN[n.kind] === column)
    .sort(
      (a, b) =>
        Number(b.kind === "member" || b.kind === "payout") -
          Number(a.kind === "member" || a.kind === "payout") ||
        a.label.localeCompare(b.label),
    );

const TOP = 34;
const BOTTOM = 46;

export function flowHeight(nodes: FlowNode[], compact: boolean) {
  const busiest = Math.max(
    inColumn(nodes, 1).length,
    inColumn(nodes, 3).length,
  );
  return Math.max(
    compact ? 420 : 480,
    TOP + BOTTOM + busiest * (compact ? 46 : 38),
  );
}

/** Places every node left to right and draws its links. Wide panels stagger the organizations, so more fit in view. */
export function placeGraph(
  { nodes, links }: FlowGraph,
  W: number,
  H: number,
  compact: boolean,
) {
  const xs = compact ? [0.09, 0.37, 0.67, 0.93] : [0.09, 0.37, 0.66, 0.88];
  const room = H - TOP - BOTTOM;
  xs.forEach((x, column) => {
    const list = inColumn(nodes, column);
    list.forEach((n, i) => {
      const stagger =
        compact || column !== 1 || list.length < 4
          ? 0
          : (i % 2 ? 1 : -1) * 0.052;
      n.x = W * (x + stagger);
      n.y = TOP + (room * (i + 0.5)) / list.length;
      if (compact) n.r = Math.min(n.r, 15);
    });
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  // The missions sit level with the events they serve, clear of the bank accounts' lines.
  const missions = byId.get("missions");
  const events = nodes.filter((n) => n.kind === "event");
  if (missions && events.length)
    missions.y = events.reduce((sum, n) => sum + n.y, 0) / events.length;
  for (const l of links) {
    const a = byId.get(l.from)!;
    const b = byId.get(l.to)!;
    const dx = (b.x - a.x) * 0.5;
    Object.assign(l, {
      p0: [a.x, a.y],
      c1: [a.x + dx, a.y],
      c2: [b.x - dx, b.y],
      p3: [b.x, b.y],
    });
  }
}
