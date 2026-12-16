import type {
  EventAssignment,
  EventDetail,
  PublicEventDetail,
  PublicRequest,
  PublicRequestItem,
  StockContribution,
} from "@/lib/api";
import { fromMilli, toMilli } from "@/lib/quantity";
import type { EventOrganization } from "./org-colors";
import { portion } from "./units";

// The allocation board: who gives what to which request, for one category and unit at a time so different units are
// never added together. Quantities stay in whole thousandths (bigint); the backend checks every one again.

const ZERO = BigInt(0);
const sum = (values: bigint[]) => values.reduce((a, b) => a + b, ZERO);
const max0 = (value: bigint) => (value > ZERO ? value : ZERO);

/** All shows drafts and approved together; rejected and withdrawn proposals are never on the board. */
export type BoardStatus = "all" | "draft" | "approved";

/** One category in one unit, e.g. drinking water in litres. */
export type Lane = {
  key: string;
  code: string;
  name: string;
  unit: string;
  openItems: number;
};

export type BoardOrg = {
  org: EventOrganization;
  color: string;
  /** Declared to the event in this lane, and what is left after accepted allocations. */
  contributed: bigint;
  remaining: bigint;
  contributions: StockContribution[];
  /** Drafts and approved allocations of its stock in this lane. */
  draft: bigint;
  approved: bigint;
  /** Drafts waiting on each of its stock lines, across every request. */
  waitingByStock: Map<string, bigint>;
};

export type BoardItem = {
  item: PublicRequestItem;
  request: PublicRequest;
  target: bigint;
  /** Completed and committed: already on its way or delivered. */
  covered: bigint;
  /** What the request will still take (the backend's figure). */
  available: bigint;
  draft: bigint;
  /** Covered by something other than this board's allocations. */
  other: bigint;
  allocatable: boolean;
};

export type Flow = {
  orgId: string;
  itemId: string;
  draft: bigint;
  approved: bigint;
  proposals: EventAssignment[];
};

export type Board = {
  lane: Lane;
  orgs: BoardOrg[];
  items: BoardItem[];
  flows: Flow[];
};

export const laneKey = (code: string, unit: string) => `${code}|${unit}`;

/** Goods and service items the board can show: funds are donated, never allocated, and closed items are done. */
const onBoard = (item: PublicRequestItem) =>
  item.type !== "FUNDS" && item.status !== "CLOSED";

export const isOpen = (item: PublicRequestItem) =>
  item.status === "OPEN" && toMilli(item.progress.availableQuantity) > ZERO;

/** Every category and unit with a request item or declared stock, the ones with the most open items first. */
export function boardLanes(
  needs: PublicEventDetail,
  event: EventDetail,
): Lane[] {
  const lanes = new Map<string, Lane>();
  const add = (code: string, name: string, unit: string, open: boolean) => {
    const key = laneKey(code, unit);
    const lane = lanes.get(key) ?? { key, code, name, unit, openItems: 0 };
    if (open) lane.openItems += 1;
    lanes.set(key, lane);
  };
  for (const request of needs.requests)
    for (const item of request.items.filter(onBoard))
      add(item.category.code, item.category.name, item.unit, isOpen(item));
  for (const p of event.participations.filter((p) => p.status === "ACTIVE"))
    for (const c of p.contributions)
      add(
        c.inventory.category.code,
        c.inventory.category.name,
        c.inventory.unit,
        false,
      );
  return [...lanes.values()].sort(
    (a, b) => b.openItems - a.openItems || a.name.localeCompare(b.name),
  );
}

type BuildInput = {
  lane: Lane;
  needs: PublicEventDetail;
  event: EventDetail;
  /** Taking part, lead first. */
  organizations: EventOrganization[];
  colorOf: (orgId: string) => string;
  /** PROPOSED and OWNER_ACCEPTED proposals of the event. */
  proposals: EventAssignment[];
};

export function buildBoard({
  lane,
  needs,
  event,
  organizations,
  colorOf,
  proposals,
}: BuildInput): Board {
  const inLane = (code: string, unit: string) =>
    laneKey(code, unit) === lane.key;
  const laneProposals = proposals.filter(
    (p) =>
      inLane(p.item.category.code, p.item.unit) &&
      (p.status === "PROPOSED" ||
        // A cancelled mission gave its portion back (2026-12-14): it no longer counts toward the item.
        (p.status === "OWNER_ACCEPTED" && p.missionStatus !== "CANCELLED")),
  );

  const flows = new Map<string, Flow>();
  for (const p of laneProposals) {
    const key = `${p.stock.owner.id}|${p.item.id}`;
    const flow = flows.get(key) ?? {
      orgId: p.stock.owner.id,
      itemId: p.item.id,
      draft: ZERO,
      approved: ZERO,
      proposals: [],
    };
    if (p.status === "PROPOSED") flow.draft += toMilli(p.quantity);
    else flow.approved += toMilli(p.quantity);
    flow.proposals.push(p);
    flows.set(key, flow);
  }
  const flowList = [...flows.values()];

  const contributionsOf = new Map(
    event.participations.map((p) => [
      p.organization.id,
      p.status === "ACTIVE" ? p.contributions : [],
    ]),
  );
  const orgs: BoardOrg[] = organizations
    .map((org) => {
      const contributions = (contributionsOf.get(org.id) ?? []).filter((c) =>
        inLane(c.inventory.category.code, c.inventory.unit),
      );
      const own = flowList.filter((f) => f.orgId === org.id);
      const waitingByStock = new Map<string, bigint>();
      for (const p of own.flatMap((f) => f.proposals))
        if (p.status === "PROPOSED")
          waitingByStock.set(
            p.stock.contributionId,
            (waitingByStock.get(p.stock.contributionId) ?? ZERO) +
              toMilli(p.quantity),
          );
      return {
        waitingByStock,
        org,
        color: colorOf(org.id),
        contributions,
        contributed: sum(
          contributions.map((c) => toMilli(c.contributedQuantity)),
        ),
        remaining: sum(contributions.map((c) => toMilli(c.remainingQuantity))),
        draft: sum(own.map((f) => f.draft)),
        approved: sum(own.map((f) => f.approved)),
      };
    })
    .filter(
      (o) => o.contributions.length > 0 || o.draft > ZERO || o.approved > ZERO,
    );

  const items: BoardItem[] = needs.requests
    .flatMap((request) =>
      request.items
        .filter(
          (item) => onBoard(item) && inLane(item.category.code, item.unit),
        )
        .map((item) => ({ request, item })),
    )
    .map(({ request, item }) => {
      const own = flowList.filter((f) => f.itemId === item.id);
      const covered =
        toMilli(item.progress.completedQuantity) +
        toMilli(item.progress.committedQuantity);
      return {
        item,
        request,
        target: toMilli(item.targetQuantity),
        covered,
        available: toMilli(item.progress.availableQuantity),
        draft: sum(own.map((f) => f.draft)),
        other: max0(covered - sum(own.map((f) => f.approved))),
        allocatable: isOpen(item),
      };
    });

  return { lane, orgs, items, flows: flowList };
}

export type BoardSort =
  "urgent" | "short" | "need" | "allocated" | "newest" | "oldest" | "title";

export const SORTS = [
  { value: "urgent", label: "Most urgent" },
  { value: "short", label: "Most short" },
  { value: "need", label: "Most left to cover" },
  { value: "allocated", label: "Most allocated" },
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "title", label: "Request A–Z" },
] as const satisfies readonly { value: BoardSort; label: string }[];

const desc = (a: bigint, b: bigint) => (b > a ? 1 : b < a ? -1 : 0);

/** The board's requests in the chosen order; ties fall back to the request title. */
export function sortItems(board: Board, sort: BoardSort): BoardItem[] {
  const allocated = (i: BoardItem) =>
    board.flows
      .filter((f) => f.itemId === i.item.id)
      .reduce((a, f) => a + f.draft + f.approved, ZERO);
  const byTitle = (a: BoardItem, b: BoardItem) =>
    a.request.title.localeCompare(b.request.title);
  const compare: Record<BoardSort, (a: BoardItem, b: BoardItem) => number> = {
    urgent: () => 0,
    short: (a, b) => desc(shortfall(a), shortfall(b)),
    need: (a, b) => desc(a.target, b.target),
    allocated: (a, b) => desc(allocated(a), allocated(b)),
    newest: (a, b) => b.request.createdAt.localeCompare(a.request.createdAt),
    oldest: (a, b) => a.request.createdAt.localeCompare(b.request.createdAt),
    title: () => 0,
  };
  return board.items.toSorted((a, b) => compare[sort](a, b) || byTitle(a, b));
}

/** One request with its items, each in the board of its own category and unit. */
export type RequestGroup = {
  request: PublicRequest;
  rows: { board: Board; row: BoardItem }[];
};

/**
 * The boards' items gathered by request, so one request's items sit together whatever their categories. Units differ
 * between items, so requests are ordered by shares of each item's own need, never by added quantities.
 */
export function groupByRequest(
  boards: Board[],
  sort: BoardSort,
  /** Urgency score by request id, for "Most urgent". */
  scores: ReadonlyMap<string, number> = new Map(),
  /** Requests to list even with nothing on a board (funds only, or all closed). */
  every: PublicRequest[] = [],
): RequestGroup[] {
  const groups = new Map<string, RequestGroup>();
  for (const request of every) groups.set(request.id, { request, rows: [] });
  for (const board of boards)
    for (const row of board.items) {
      const group = groups.get(row.request.id) ?? {
        request: row.request,
        rows: [],
      };
      group.rows.push({ board, row });
      groups.set(row.request.id, group);
    }
  const share = (part: bigint, row: BoardItem) =>
    row.target > ZERO ? Number(part) / Number(row.target) : 0;
  const given = (board: Board, row: BoardItem) =>
    board.flows
      .filter((f) => f.itemId === row.item.id)
      .reduce((a, f) => a + f.draft + f.approved, ZERO);
  const total = (g: RequestGroup, of: (b: Board, r: BoardItem) => number) =>
    g.rows.reduce((a, { board, row }) => a + of(board, row), 0);
  // The most short: the item furthest from covered; then how much is short across the request's items.
  const worst = (g: RequestGroup) =>
    Math.max(0, ...g.rows.map(({ row }) => share(shortfall(row), row)));
  // As the Requests tab ordered them: scored first by score, then unscored, then requests already met.
  const rank = (g: RequestGroup) =>
    g.request.status === "TARGET_MET" ? 2 : scores.has(g.request.id) ? 0 : 1;
  const short = (g: RequestGroup) => total(g, (_, r) => share(shortfall(r), r));
  const compare: Record<
    BoardSort,
    (a: RequestGroup, b: RequestGroup) => number
  > = {
    urgent: (a, b) =>
      rank(a) - rank(b) ||
      (scores.get(b.request.id) ?? 0) - (scores.get(a.request.id) ?? 0) ||
      b.request.createdAt.localeCompare(a.request.createdAt),
    short: (a, b) => worst(b) - worst(a) || short(b) - short(a),
    need: (a, b) => short(b) - short(a) || b.rows.length - a.rows.length,
    allocated: (a, b) =>
      total(b, (bd, r) => share(given(bd, r), r)) -
      total(a, (bd, r) => share(given(bd, r), r)),
    newest: (a, b) => b.request.createdAt.localeCompare(a.request.createdAt),
    oldest: (a, b) => a.request.createdAt.localeCompare(b.request.createdAt),
    title: () => 0,
  };
  return [...groups.values()]
    .map((g) => ({
      ...g,
      // Within a request, a fixed order by name: an item must not move as it is allocated or answered (its figures
      // change in two steps while the proposals and the needs refresh one after the other).
      rows: g.rows.toSorted((a, b) =>
        a.row.item.description.localeCompare(b.row.item.description),
      ),
    }))
    .sort(
      (a, b) =>
        compare[sort](a, b) || a.request.title.localeCompare(b.request.title),
    );
}

/** How far a request is covered, proposals included: the average of its items' shares, so units never mix. */
export function requestCoverage(group: RequestGroup): number {
  if (!group.rows.length) return group.request.status === "TARGET_MET" ? 1 : 0;
  const shares = group.rows.map(({ row }) =>
    row.target > ZERO
      ? // Committed and delivered only: a proposal still waiting covers nothing yet.
        Math.min(1, 1 - Number(max0(row.available)) / Number(row.target))
      : 1,
  );
  return shares.reduce((a, b) => a + b, 0) / shares.length;
}

/** Still lacks stock somewhere. */
export const needsStock = (group: RequestGroup) =>
  group.rows.some(({ row }) => row.allocatable && shortfall(row) > ZERO);

/** Has a proposal its owner has not answered. */
export const hasWaiting = (group: RequestGroup) =>
  group.rows.some(({ row }) => row.draft > ZERO);

/** Whether a request matches a search: its ID, title, place or any item's name. */
export function matchesRequest(
  group: RequestGroup,
  ref: string,
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const { request, rows } = group;
  return [
    ref,
    request.title,
    request.location.name,
    request.location.area ?? "",
    ...rows.map(({ row }) => row.item.description),
  ].some((text) => text.toLowerCase().includes(q));
}

/** What a request item can still take, waiting proposals counted. */
export const itemRoom = (item: BoardItem) => max0(item.available - item.draft);

/** What one stock line can still give, proposals already waiting on it counted. */
export const stockRoom = (org: BoardOrg, stock: StockContribution) =>
  max0(
    toMilli(stock.remainingQuantity) -
      (org.waitingByStock.get(stock.id) ?? ZERO),
  );

/** What a request item still lacks once its drafts are counted. */
export const shortfall = (item: BoardItem) => max0(item.available - item.draft);

/** Drafts beyond what the item will still take: the backend refuses whichever is accepted last. */
export const overProposed = (item: BoardItem) =>
  max0(item.draft - item.available);

/** Drafts beyond what the organization has left: its coordinators can't accept them all. */
export const overCommitted = (org: BoardOrg) => max0(org.draft - org.remaining);

/** What fills a request before this filter's ribbons: with drafts only, approved allocations count as covered. */
export const coveredElsewhere = (item: BoardItem, status: BoardStatus) =>
  status === "draft" ? item.covered : item.other;

/** A flow's quantity under the status filter. */
export const shown = (
  f: { draft: bigint; approved: bigint },
  status: BoardStatus,
) =>
  status === "draft"
    ? f.draft
    : status === "approved"
      ? f.approved
      : f.draft + f.approved;

export const flowOf = (board: Board, orgId: string, itemId: string) =>
  board.flows.find((f) => f.orgId === orgId && f.itemId === itemId);

/** "1,200 L", "3 people". */
export const amount = (milli: bigint, unit: string) =>
  portion(fromMilli(milli), unit);

/** A whole percentage of `part` in `whole`, capped at 999. */
export const percent = (part: bigint, whole: bigint) =>
  whole > ZERO
    ? Math.min(999, Math.round((Number(part) / Number(whole)) * 100))
    : 0;

/** For drawing only: thousandths as a plain number. */
export const toNumber = (milli: bigint) => Number(milli) / 1000;

export { ZERO };

/** Draft stripes in an organization's colour, as an inline background. */
export const draftStripes = (color: string) => ({
  backgroundImage: `repeating-linear-gradient(45deg, ${color} 0 2px, color-mix(in oklab, ${color} 18%, transparent) 2px 5px)`,
});

/** One piece of a request item on the editor's bar. */
export type Portion = {
  key: string;
  kind: "elsewhere" | "completed" | "committed" | "proposing";
  value: bigint;
  org?: BoardOrg;
  proposal?: EventAssignment;
};

/**
 * What already fills a request item, piece by piece: delivered, committed (on the way), then proposals still waiting.
 * A cancelled mission gave its stock and need back, so its allocation no longer counts. Anything covered by other
 * means comes first as one grey piece.
 */
export function portionsOf(
  board: Board,
  item: BoardItem,
  missionStatus: ReadonlyMap<string, string>,
): Portion[] {
  const orgOf = new Map(board.orgs.map((o) => [o.org.id, o]));
  const rank = { completed: 0, committed: 1, proposing: 2 } as const;
  const pieces: Portion[] = [];
  for (const flow of board.flows.filter((f) => f.itemId === item.item.id))
    for (const p of flow.proposals) {
      // The allocation carries its mission's state; the map covers older responses.
      const state =
        p.missionStatus ??
        (p.missionId ? missionStatus.get(p.missionId) : undefined);
      if (state === "CANCELLED") continue;
      const kind =
        p.status === "PROPOSED"
          ? "proposing"
          : state === "COMPLETED"
            ? "completed"
            : "committed";
      pieces.push({
        key: p.id,
        kind,
        value: toMilli(p.quantity),
        org: orgOf.get(flow.orgId),
        proposal: p,
      });
    }
  const order = board.orgs.map((o) => o.org.id);
  pieces.sort(
    (a, b) =>
      rank[a.kind as keyof typeof rank] - rank[b.kind as keyof typeof rank] ||
      order.indexOf(a.org?.org.id ?? "") - order.indexOf(b.org?.org.id ?? "") ||
      a.proposal!.createdAt.localeCompare(b.proposal!.createdAt),
  );
  const counted = sum(
    pieces.filter((p) => p.kind !== "proposing").map((p) => p.value),
  );
  const elsewhere = max0(item.covered - counted);
  return elsewhere > ZERO
    ? [{ key: "elsewhere", kind: "elsewhere", value: elsewhere }, ...pieces]
    : pieces;
}
