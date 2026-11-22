// Quantities are decimal strings with up to 3 places (the API's Decimal(14,3)). They are compared and
// added as whole thousandths, never as floating-point numbers, so "0.1" + "0.2" stays exact.

/** The pattern the backend accepts: up to 11 whole digits and 3 decimal places. */
export const QUANTITY_PATTERN = /^\d{1,11}(\.\d{1,3})?$/;

export function toMilli(value: string): bigint {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(3, "0").slice(0, 3));
}

export function fromMilli(value: bigint): string {
  const digits = value.toString().padStart(4, "0");
  const fraction = digits.slice(-3).replace(/0+$/, "");
  return digits.slice(0, -3) + (fraction ? `.${fraction}` : "");
}

const grouping = new Intl.NumberFormat("en-MY");

/** "1234.5" → "1,234.5", without passing through a floating-point number. */
export function formatQuantity(value: string): string {
  const [whole, fraction] = value.split(".");
  return grouping.format(BigInt(whole)) + (fraction ? `.${fraction}` : "");
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
