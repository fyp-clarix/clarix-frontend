import type { LeaderboardEntry, LeaderboardParams } from "@/lib/api";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";

// The leaderboard's filters, as they appear in the URL (shareable), and how a score reads.

export type Scope = "all" | "organizations" | "people";
export type Kind = "all" | "deliveries" | "volunteering" | "donations";
export type Period = "all" | "year" | "30d" | "7d";
export type Sort = "points" | "missions" | "donated";
export type Filters = {
  scope: Scope;
  kind: Kind;
  period: Period;
  sort: Sort;
  category: string | null;
  event: string | null;
};

export const DEFAULT_FILTERS: Filters = {
  scope: "all",
  kind: "all",
  period: "all",
  sort: "points",
  category: null,
  event: null,
};

export const SCOPES: { value: Scope; label: string }[] = [
  { value: "all", label: "Everyone" },
  { value: "organizations", label: "Organizations" },
  { value: "people", label: "People" },
];
export const PERIODS: { value: Period; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "year", label: "This year" },
  { value: "30d", label: "30 days" },
  { value: "7d", label: "7 days" },
];
export const KINDS: { value: Kind; label: string }[] = [
  { value: "all", label: "Every contribution" },
  { value: "deliveries", label: "Deliveries" },
  { value: "volunteering", label: "Volunteering" },
  { value: "donations", label: "Donations" },
];
export const SORTS: { value: Sort; label: string }[] = [
  { value: "points", label: "Impact points" },
  { value: "missions", label: "Missions completed" },
  { value: "donated", label: "Amount donated" },
];

const pick = <T extends string>(
  value: string | null,
  options: { value: T }[],
  fallback: T,
): T => (options.some((o) => o.value === value) ? (value as T) : fallback);

export function readFilters(search: URLSearchParams): Filters {
  return {
    scope: pick(search.get("scope"), SCOPES, "all"),
    kind: pick(search.get("kind"), KINDS, "all"),
    period: pick(search.get("period"), PERIODS, "all"),
    sort: pick(search.get("sort"), SORTS, "points"),
    category: search.get("category"),
    event: search.get("event"),
  };
}

export function toParams(f: Filters): LeaderboardParams {
  return {
    scope: f.scope,
    kind: f.kind,
    period: f.period,
    sort: f.sort,
    limit: 50,
    ...(f.category ? { category: f.category } : {}),
    ...(f.event ? { eventId: f.event } : {}),
  };
}

export function toSearch(f: Filters): string {
  const q = new URLSearchParams();
  (Object.keys(f) as (keyof Filters)[]).forEach((k) => {
    const v = f[k];
    if (v && v !== DEFAULT_FILTERS[k]) q.set(k, v);
  });
  const s = q.toString();
  return s ? `?${s}` : "";
}

const points = new Intl.NumberFormat("en-MY", { maximumFractionDigits: 2 });

/** The figure a row shows, in the measure the board is ranked by. */
export function scoreOf(
  e: LeaderboardEntry,
  sort: Sort,
): { value: string; unit: string } {
  if (sort === "missions")
    return {
      value: String(e.deliveries + e.volunteerMissions),
      unit: e.deliveries + e.volunteerMissions === 1 ? "mission" : "missions",
    };
  if (sort === "donated")
    return { value: formatAmount(e.donated), unit: TOKEN_SYMBOL };
  return { value: points.format(e.points), unit: "pts" };
}

export const formatPoints = (n: number) => points.format(n);

/** Gold, silver and bronze: the ring, the plinth and the medal of the first three. */
export const MEDAL = {
  1: {
    label: "Gold",
    from: "#F4D98B",
    via: "#D4A93C",
    to: "#8F6A1C",
    text: "#5B4210",
    glow: "rgba(212,169,60,0.45)",
  },
  2: {
    label: "Silver",
    from: "#F1F3F5",
    via: "#B9C2CA",
    to: "#6F7B86",
    text: "#3B444C",
    glow: "rgba(185,194,202,0.45)",
  },
  3: {
    label: "Bronze",
    from: "#F0C39B",
    via: "#B97A48",
    to: "#6E4220",
    text: "#4A2A12",
    glow: "rgba(185,122,72,0.4)",
  },
} as const;
export type Place = keyof typeof MEDAL;
export const isPlace = (rank: number): rank is Place => rank >= 1 && rank <= 3;
