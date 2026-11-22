import type { MapPin } from "@/components/display/malaysia-map";
import type { InventoryItem, Location } from "@/lib/api";

export type StockStatus = "ok" | "low" | "out" | "unset";
export type StatusFilter = "all" | "attention" | "low" | "out";

// Quantities are decimal strings with up to 3 places, so they are compared and added as whole thousandths.
function toMilli(value: string) {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(3, "0").slice(0, 3));
}

function fromMilli(value: bigint) {
  const digits = value.toString().padStart(4, "0");
  const fraction = digits.slice(-3).replace(/0+$/, "");
  return digits.slice(0, -3) + (fraction ? `.${fraction}` : "");
}

const ZERO = BigInt(0);
const grouping = new Intl.NumberFormat("en-MY");

/** "1234.5" → "1,234.5", without passing through a floating-point number. */
export function formatQuantity(value: string) {
  const [whole, fraction] = value.split(".");
  return grouping.format(BigInt(whole)) + (fraction ? `.${fraction}` : "");
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function stockStatus(row: InventoryItem): StockStatus {
  const quantity = toMilli(row.availableQuantity);
  if (quantity === ZERO) return "out";
  if (row.lowStockThreshold === null) return "unset";
  return quantity <= toMilli(row.lowStockThreshold) ? "low" : "ok";
}

export const needsAttention = (row: InventoryItem) => ["low", "out"].includes(stockStatus(row));

export function matchesStatus(row: InventoryItem, filter: StatusFilter) {
  if (filter === "all") return true;
  return filter === "attention" ? needsAttention(row) : stockStatus(row) === filter;
}

const STATUS_RANK: Record<StockStatus, number> = { out: 0, low: 1, ok: 2, unset: 3 };

/** Out of stock first, then whichever row is closest to its alert level. */
export function compareUrgency(a: InventoryItem, b: InventoryItem) {
  const rank = STATUS_RANK[stockStatus(a)] - STATUS_RANK[stockStatus(b)];
  if (rank !== 0 || a.lowStockThreshold === null || b.lowStockThreshold === null) return rank;
  return Number(a.availableQuantity) / Number(a.lowStockThreshold) - Number(b.availableQuantity) / Number(b.lowStockThreshold);
}

export const compareQuantity = (a: InventoryItem, b: InventoryItem) => {
  const difference = toMilli(a.availableQuantity) - toMilli(b.availableQuantity);
  return difference === ZERO ? 0 : difference > ZERO ? 1 : -1;
};

/** How full the row's bar is, from 0 to 1. A full bar is 4× the alert level, so the alert tick sits at 25%. */
export function stockLevel(row: InventoryItem, rows: InventoryItem[]) {
  const quantity = Number(row.availableQuantity);
  if (row.lowStockThreshold !== null) return Math.min(1, quantity / (Number(row.lowStockThreshold) * 4));
  // No alert level: measure against the largest row of the same category and unit.
  const largest = Math.max(1, ...rows.filter((r) => r.category.id === row.category.id && r.unit === row.unit).map((r) => Number(r.availableQuantity)));
  return Math.min(1, quantity / largest);
}

/** Totals per unit, never across units: kg and litres can't be added. */
export function unitTotals(rows: InventoryItem[]) {
  const totals = new Map<string, bigint>();
  for (const row of rows) totals.set(row.unit, (totals.get(row.unit) ?? ZERO) + toMilli(row.availableQuantity));
  return [...totals].map(([unit, total]) => ({ unit, total: fromMilli(total) }));
}

export type StockBar = { key: string; label: string; total: string; attention: boolean };
export type StockBarGroup = { unit: string; bars: StockBar[] };

/** Groups rows by unit, then by keyOf, largest first. Used for the by-site and by-item breakdowns. */
export function stockBreakdown(rows: InventoryItem[], keyOf: (row: InventoryItem) => string, labelOf: (row: InventoryItem) => string): StockBarGroup[] {
  const units = new Map<string, Map<string, { label: string; milli: bigint; attention: boolean }>>();
  for (const row of rows) {
    const group = units.get(row.unit) ?? new Map();
    const entry = group.get(keyOf(row)) ?? { label: labelOf(row), milli: ZERO, attention: false };
    entry.milli += toMilli(row.availableQuantity);
    entry.attention ||= needsAttention(row);
    group.set(keyOf(row), entry);
    units.set(row.unit, group);
  }
  return [...units].map(([unit, group]) => ({
    unit,
    bars: [...group]
      .sort(([, a], [, b]) => (a.milli === b.milli ? 0 : a.milli < b.milli ? 1 : -1))
      .map(([key, entry]) => ({ key, label: entry.label, total: fromMilli(entry.milli), attention: entry.attention })),
  }));
}

export type InventorySite = InventoryItem["location"] & { rows: InventoryItem[]; attention: number };

export function stockSites(rows: InventoryItem[]): InventorySite[] {
  const sites = new Map<string, InventorySite>();
  for (const row of rows) {
    const site = sites.get(row.location.id) ?? { ...row.location, rows: [], attention: 0 };
    site.rows.push(row);
    if (needsAttention(row)) site.attention += 1;
    sites.set(row.location.id, site);
  }
  return [...sites.values()];
}

/** One pin per site, placed by the coordinates in the locations lookup; a site missing from it gets no pin. */
export function sitePins(sites: InventorySite[], locations: Location[]): MapPin[] {
  const coordinates = new Map(locations.map((location) => [location.id, location]));
  return sites.flatMap((site) => {
    const place = coordinates.get(site.id);
    if (!place) return [];
    return [{
    id: site.id,
    latitude: place.latitude,
    longitude: place.longitude,
    label: site.name,
    count: site.rows.length,
    attention: site.attention > 0,
    ariaLabel: `${site.name}: ${plural(site.rows.length, "stock line")}${site.attention ? `, ${site.attention} need attention` : ""}`,
  }];
  });
}

export const categorySlug = (code: string) => code.toLowerCase().replaceAll("_", "-");
