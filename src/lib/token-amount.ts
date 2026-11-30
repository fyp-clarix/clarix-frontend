/**
 * The symbol shown for token amounts. Transak's widget shows USDC, so the interface does too (2026-11-30); on Sepolia the
 * token is Transak's test token TRNSK, and the API keeps its names (tokenAmount, balances.trnsk). See docs/payments.md.
 */
export const TOKEN_SYMBOL = "USDC";

/** A funds item's unit arrives as the token's name (TRNSK); screens show the display symbol instead. */
export const displayUnit = (unit: string) => (unit === "TRNSK" ? TOKEN_SYMBOL : unit);

// TRNSK and fiat amounts are decimal strings with up to 18 places (TRNSK) or 2 (fiat). They are compared as whole
// smallest units in bigint, never as floating-point numbers, so "0.1" + "0.2" stays exact.

const TOKEN_DECIMALS = 18;

/** Up to 20 whole digits and 18 decimal places: the backend's off-ramp pattern. */
export const TOKEN_PATTERN = /^\d{1,20}(\.\d{1,18})?$/;
/** Up to 10 whole digits and 2 decimal places: the backend's on-ramp fiat pattern. */
export const FIAT_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;

export function toTokenUnits(value: string): bigint {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(TOKEN_DECIMALS, "0").slice(0, TOKEN_DECIMALS));
}

export function fromTokenUnits(units: bigint): string {
  const digits = units.toString().padStart(TOKEN_DECIMALS + 1, "0");
  const fraction = digits.slice(-TOKEN_DECIMALS).replace(/0+$/, "");
  return digits.slice(0, -TOKEN_DECIMALS) + (fraction ? `.${fraction}` : "");
}

/** The smaller of two amounts, as a string. */
export const minAmount = (a: string, b: string) => (toTokenUnits(a) <= toTokenUnits(b) ? a : b);

export const isPositive = (value: string) => toTokenUnits(value) > BigInt(0);

const grouping = new Intl.NumberFormat("en-MY");

/** "1234.5" → "1,234.5", without passing through a floating-point number. */
export function formatAmount(value: string): string {
  const [whole, fraction] = value.split(".");
  return grouping.format(BigInt(whole)) + (fraction ? `.${fraction}` : "");
}
