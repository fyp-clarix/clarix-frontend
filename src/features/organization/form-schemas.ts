import { z } from "zod";

// Mirrors the backend DTOs in clarix-backend/src/features/organization; the server stays authoritative.
const choose = (message: string) => z.string().min(1, message);

const quantityPattern = /^\d{1,11}(\.\d{1,3})?$/;

export const quantitySchema = z
  .string()
  .trim()
  .regex(quantityPattern, "Enter a number with at most 3 decimal places");

const isThreshold = (v: string) => quantityPattern.test(v) && /[1-9]/.test(v);
const thresholdMessage = "Enter a number above 0 with at most 3 decimal places";

/** Malaysia's extent, as the backend checks a site's point. */
export const MALAYSIA_EXTENT = {
  latitude: [0.8, 7.5],
  longitude: [99.5, 119.5],
} as const;

// A point chosen on the map: null until the site is placed.
const coordinate = (axis: keyof typeof MALAYSIA_EXTENT) =>
  z
    .number()
    .nullable()
    .refine((value) => value !== null, "Click the map to place this site")
    .refine(
      (value) =>
        value === null ||
        (value >= MALAYSIA_EXTENT[axis][0] &&
          value <= MALAYSIA_EXTENT[axis][1]),
      "Place the site in Malaysia",
    )
    .transform((value) => value as number);

// One of the organization's own sites (2026-12-14): a warehouse, office or hall, never a home.
export const siteSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name the site")
    .max(200, "Use 200 characters or fewer"),
  publicAddress: z
    .string()
    .trim()
    .min(1, "Enter the site's address")
    .max(500, "Use 500 characters or fewer"),
  area: z
    .string()
    .trim()
    .max(100, "Use 100 characters or fewer")
    .transform((value) => value || null),
  latitude: coordinate("latitude"),
  longitude: coordinate("longitude"),
});

export const applySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter the organization's name")
    .max(200, "Use 200 characters or fewer"),
  type: choose("Choose a type").pipe(z.enum(["NGO", "GOVERNMENT_AGENCY"])),
  verificationEvidenceRef: z
    .string()
    .trim()
    .min(1, "Enter a reference we can check")
    .max(500, "Use 500 characters or fewer"),
  sites: z.array(siteSchema).max(10, "Add up to 10 sites"),
});

export const addMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address")),
  role: choose("Choose a role").pipe(
    z.enum(["ORG_ADMIN", "LEAD_COORDINATOR", "COORDINATOR", "STAFF"]),
  ),
});

export const stockSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter the item name")
    .max(100, "Use 100 characters or fewer"),
  categoryId: choose("Choose a category"),
  unit: choose("Choose a unit"),
  locationId: choose("Choose a site"),
  availableQuantity: quantitySchema,
  // Empty means no alert level, which the API takes as null.
  lowStockThreshold: z
    .string()
    .trim()
    .refine((v) => v === "" || isThreshold(v), thresholdMessage)
    .transform((v) => (v === "" ? null : v)),
});

export const quantityFormSchema = z.object({
  availableQuantity: quantitySchema,
});

export const thresholdFormSchema = z.object({
  lowStockThreshold: z.string().trim().refine(isThreshold, thresholdMessage),
});

export const reviewSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, "Enter a reason")
    .max(1000, "Use 1000 characters or fewer"),
});

export type ApplyValues = z.input<typeof applySchema>;
export type ApplyOutput = z.output<typeof applySchema>;
export type SiteValues = z.input<typeof siteSchema>;
export type AddMemberValues = z.input<typeof addMemberSchema>;
export type AddMemberOutput = z.output<typeof addMemberSchema>;
export type StockValues = z.input<typeof stockSchema>;
export type StockOutput = z.output<typeof stockSchema>;
export type QuantityValues = z.input<typeof quantityFormSchema>;
export type ThresholdValues = z.input<typeof thresholdFormSchema>;
export type ReviewValues = z.input<typeof reviewSchema>;
