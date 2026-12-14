import { formatQuantity } from "@/lib/quantity";

// How a unit reads for people. "person" is a head count; truck, van and boat are vehicles.

const VEHICLES = new Set(["truck", "van", "boat"]);

export const isHeadCount = (unit: string) => unit === "person";

/** The quantity field's label for an item's unit. */
export const quantityLabel = (unit: string) =>
  isHeadCount(unit)
    ? "Head count"
    : VEHICLES.has(unit)
      ? "Vehicles"
      : "Quantity";

/** The unit as shown next to a number: "person" reads as "people" for anything but one. */
export const unitLabel = (unit: string, quantity: string) =>
  isHeadCount(unit) ? (quantity === "1" ? "person" : "people") : unit;

/** "60 pack", "3 people": a quantity with its unit, grouped exactly. */
export const portion = (quantity: string, unit: string) =>
  `${formatQuantity(quantity)} ${unitLabel(unit, quantity)}`;
