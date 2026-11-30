import type { SmallCount } from "@/lib/api";
import { formatQuantity } from "@/lib/quantity";
import { displayUnit, formatAmount } from "@/lib/token-amount";

// Report figures. Decimal strings are only ever compared or totalled within one category and unit; a share is a
// display ratio, so Number() is precise enough there.

const count = new Intl.NumberFormat("en-MY");
const whole = new Intl.NumberFormat("en-MY", { maximumFractionDigits: 0 });

export const fmtCount = (n: number) => count.format(n);
export const fmtQty = (q: string) => formatQuantity(q);
/** Token amounts in tiles: whole numbers when large, up to 2 dp otherwise. */
export const fmtUsdc = (t: string) =>
  Number(t) >= 1000 ? whole.format(Number(t)) : formatAmount(t);

/** 0–100, safe for an empty target. */
export const share = (part: string | number, total: string | number) => {
  const t = Number(total);
  return t > 0 ? Math.min(100, Math.max(0, (Number(part) / t) * 100)) : 0;
};

export const fmtPct = (ratio: number | null) =>
  ratio === null ? "—" : `${Math.round(ratio * 100)}%`;

/** "9.5 h", "2.1 d", or "—" when nothing happened yet. */
export function fmtHours(h: number | null) {
  if (h === null) return "—";
  return h >= 48
    ? `${(h / 24).toFixed(1)} d`
    : `${h < 10 ? h.toFixed(1) : Math.round(h)} h`;
}

/** A member count that may be suppressed: "fewer than 3". */
export const fmtSmall = (n: SmallCount) =>
  n === "FEWER_THAN_3" ? "fewer than 3" : count.format(n);

/** "4 d 6 h" since a time. */
export function waited(iso: string, now: number) {
  const hours = Math.max(0, Math.floor((now - Date.parse(iso)) / 3_600_000));
  return hours >= 24
    ? `${Math.floor(hours / 24)} d ${hours % 24} h`
    : `${hours} h`;
}

/** "Food · pack": the only way quantities are ever grouped. */
export const kindLabel = (category: { name: string }, unit: string) =>
  `${category.name} · ${displayUnit(unit)}`;

export { displayUnit };
