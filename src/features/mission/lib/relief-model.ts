import type { EventDetail } from "@/lib/api";
import { requestRef } from "@/lib/format";
import {
  portionsOf,
  shortfall,
  ZERO,
  type Board,
  type BoardItem,
  type Portion,
} from "./allocation-board";
import type { EventOrganization } from "./org-colors";

// The allocation map's picture of an event (2026-12-16): where the need is (location → requests → items), where
// the stock is (one depot per organization) and who gives what to which item (arcs). The names are from its first
// drawing: a "tray" is a request (now drawn as a ring gauge) and a "tower" is one item (now one ring of it). Built on the per-category
// boards, so every figure is a share of one item's own need or one category's own stock: units are never added.

export type BlockKind = Portion["kind"];

/** One organization's portion inside an item tower. */
export type Block = {
  key: string;
  orgId: string | null;
  orgName: string;
  color: string;
  kind: BlockKind;
  /** Of the tower's height: 1 is the whole need (or everything given, when that is more). */
  from: number;
  share: number;
  value: bigint;
};

export type Tower = {
  itemId: string;
  requestId: string;
  name: string;
  unit: string;
  categoryCode: string;
  categoryName: string;
  target: bigint;
  filled: bigint;
  short: bigint;
  /** 0 to 1. */
  coverage: number;
  blocks: Block[];
  board: Board;
  row: BoardItem;
};

export type Tray = {
  requestId: string;
  ref: string;
  title: string;
  /** The mean of its items' coverage. */
  coverage: number;
  towers: Tower[];
};

export type Zone = {
  id: string;
  name: string;
  area: string | null;
  lng: number;
  lat: number;
  coverage: number;
  /** Some item here has nothing at all. */
  uncovered: boolean;
  trays: Tray[];
};

export type DepotState = "active" | "untapped" | "none";

/** One category and unit of an organization's declared stock. */
export type Sector = {
  key: string;
  code: string;
  name: string;
  unit: string;
  contributed: bigint;
  remaining: bigint;
  proposed: bigint;
  /** Shares of what it declared: given (committed or delivered) and still free. */
  given: number;
  free: number;
};

export type Depot = {
  orgId: string;
  name: string;
  logoUrl: string | null;
  color: string;
  lng: number;
  lat: number;
  siteName: string;
  /** Every site holding stock it declared here. */
  sites: string[];
  state: DepotState;
  sectors: Sector[];
  /** Mean across its sectors. */
  given: number;
};

export type Arc = {
  key: string;
  orgId: string;
  zoneId: string;
  requestId: string;
  itemId: string;
  blockKey: string;
  /** Of the item's need. */
  share: number;
  proposed: boolean;
  color: string;
};

export type ReliefModel = {
  zones: Zone[];
  depots: Depot[];
  arcs: Arc[];
  /** Organizations taking part with no site on record: listed, not drawn. */
  unplaced: string[];
  /** Towers and depots left out by the caps. */
  capped: { towers: number; depots: number };
  center: { lng: number; lat: number };
  bounds: [[number, number], [number, number]];
};

export const TOWER_CAP = 60;
export const DEPOT_CAP = 40;

const ratio = (part: bigint, whole: bigint) =>
  whole > ZERO ? Math.min(1, Number(part) / Number(whole)) : 0;
const mean = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

export function buildRelief(input: {
  /** One board per category and unit shown. */
  boards: Board[];
  event: EventDetail;
  organizations: EventOrganization[];
  colorOf: (orgId: string) => string;
  missionStatus: ReadonlyMap<string, string>;
}): ReliefModel {
  const { boards, event, organizations, colorOf, missionStatus } = input;

  // Demand: towers by request, requests by location.
  const zones = new Map<string, Zone>();
  const trays = new Map<string, Tray>();
  const arcs: Arc[] = [];
  let towers = 0;
  let cut = 0;
  const rows = boards
    .flatMap((board) => board.items.map((row) => ({ board, row })))
    // The neediest first, so the cap drops the best-covered items.
    .sort(
      (a, b) =>
        ratio(shortfall(b.row), b.row.target) -
        ratio(shortfall(a.row), a.row.target),
    );
  for (const { board, row } of rows) {
    if (towers >= TOWER_CAP) {
      cut += 1;
      continue;
    }
    towers += 1;
    const { request, item } = row;
    const at = request.location;
    const zone = zones.get(at.id) ?? {
      id: at.id,
      name: at.name,
      area: at.area,
      lng: at.longitude,
      lat: at.latitude,
      coverage: 0,
      uncovered: false,
      trays: [],
    };
    zones.set(at.id, zone);
    let tray = trays.get(request.id);
    if (!tray) {
      tray = {
        requestId: request.id,
        ref: requestRef(request.id),
        title: request.title,
        coverage: 0,
        towers: [],
      };
      trays.set(request.id, tray);
      zone.trays.push(tray);
    }

    const portions = portionsOf(board, row, missionStatus);
    const filled = portions.reduce((a, p) => a + p.value, ZERO);
    const scale = Number(filled > row.target ? filled : row.target) || 1;
    let from = 0;
    const blocks: Block[] = portions.map((p) => {
      const share = Number(p.value) / scale;
      const block: Block = {
        key: `${item.id}:${p.key}`,
        orgId: p.org?.org.id ?? null,
        orgName: p.org?.org.name ?? "Other means",
        color: p.org?.color ?? "#8b949c",
        kind: p.kind,
        from,
        share,
        value: p.value,
      };
      from += share;
      return block;
    });
    for (const b of blocks)
      if (b.orgId)
        arcs.push({
          key: b.key,
          orgId: b.orgId,
          zoneId: zone.id,
          requestId: request.id,
          itemId: item.id,
          blockKey: b.key,
          share: b.share,
          proposed: b.kind === "proposing",
          color: b.color,
        });
    tray.towers.push({
      itemId: item.id,
      requestId: request.id,
      name: item.description,
      unit: board.lane.unit,
      categoryCode: board.lane.code,
      categoryName: board.lane.name,
      target: row.target,
      filled,
      short: shortfall(row),
      coverage: ratio(filled, row.target),
      blocks,
      board,
      row,
    });
  }
  for (const zone of zones.values()) {
    for (const tray of zone.trays)
      tray.coverage = mean(tray.towers.map((t) => t.coverage));
    // The request furthest from covered first.
    zone.trays.sort((a, b) => a.coverage - b.coverage);
    const all = zone.trays.flatMap((t) => t.towers);
    zone.coverage = mean(all.map((t) => t.coverage));
    zone.uncovered = all.some((t) => t.filled === ZERO);
  }

  // Supply: one depot per organization, at the site that holds most of what it declared here.
  const active = new Set(arcs.map((a) => a.orgId));
  const depots: Depot[] = [];
  const unplaced: string[] = [];
  for (const org of organizations) {
    const part = event.participations.find(
      (p) => p.organization.id === org.id && p.status === "ACTIVE",
    );
    if (!part) continue;
    const lines = new Map<
      string,
      { name: string; lng: number; lat: number; n: number }
    >();
    for (const c of part.contributions) {
      const l = c.inventory.location;
      const line = lines.get(l.id) ?? {
        name: l.name,
        lng: l.longitude,
        lat: l.latitude,
        n: 0,
      };
      line.n += 1;
      lines.set(l.id, line);
    }
    const held = [...lines.values()].sort((a, b) => b.n - a.n);
    const base =
      held[0] ??
      (part.site
        ? {
            name: part.site.name,
            lng: part.site.longitude,
            lat: part.site.latitude,
          }
        : null);
    if (!base) {
      unplaced.push(org.name);
      continue;
    }
    const sectors: Sector[] = boards.flatMap((board) => {
      const o = board.orgs.find((x) => x.org.id === org.id);
      if (!o || o.contributed === ZERO) return [];
      return [
        {
          key: board.lane.key,
          code: board.lane.code,
          name: board.lane.name,
          unit: board.lane.unit,
          contributed: o.contributed,
          remaining: o.remaining,
          proposed: o.draft,
          given: ratio(o.contributed - o.remaining, o.contributed),
          free: ratio(o.remaining, o.contributed),
        },
      ];
    });
    depots.push({
      orgId: org.id,
      name: org.name,
      logoUrl: org.logoUrl,
      color: colorOf(org.id),
      lng: base.lng,
      lat: base.lat,
      siteName: base.name,
      sites: held.length ? held.map((h) => h.name) : [base.name],
      state: active.has(org.id)
        ? "active"
        : sectors.some((s) => s.remaining > ZERO)
          ? "untapped"
          : "none",
      sectors,
      given: mean(sectors.map((s) => s.given)),
    });
  }
  // Under the cap, those giving stay, then those who could.
  const rank = { active: 0, untapped: 1, none: 2 } as const;
  depots.sort((a, b) => rank[a.state] - rank[b.state]);
  const kept = depots.slice(0, DEPOT_CAP);

  const points = [
    ...[...zones.values()].map((z) => [z.lng, z.lat] as const),
    ...kept.map((d) => [d.lng, d.lat] as const),
  ];
  const lngs = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  const box = points.length
    ? ([
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ] as [[number, number], [number, number]])
    : ([
        [101.5, 3],
        [102, 3.5],
      ] as [[number, number], [number, number]]);

  return {
    zones: [...zones.values()],
    depots: kept,
    arcs: arcs.filter((a) => kept.some((d) => d.orgId === a.orgId)),
    unplaced,
    capped: { towers: cut, depots: depots.length - kept.length },
    center: {
      lng: (box[0][0] + box[1][0]) / 2,
      lat: (box[0][1] + box[1][1]) / 2,
    },
    bounds: box,
  };
}

/** Kilometres between two points on the ground. */
export function distanceKm(
  a: { lng: number; lat: number },
  b: { lng: number; lat: number },
) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/**
 * Organizations with free stock in a tower's category and unit and nothing on that item yet, the nearest to the
 * request's location first.
 */
export function nearbyUntapped(model: ReliefModel, tower: Tower, zone: Zone) {
  const giving = new Set(tower.blocks.map((b) => b.orgId));
  return model.depots
    .flatMap((depot) => {
      const sector = depot.sectors.find((s) => s.key === tower.board.lane.key);
      if (!sector || sector.remaining === ZERO || giving.has(depot.orgId))
        return [];
      return [{ depot, sector, km: distanceKm(depot, zone) }];
    })
    .sort((a, b) => a.km - b.km);
}
