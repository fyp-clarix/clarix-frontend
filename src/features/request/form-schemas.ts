import { QUANTITY_PATTERN } from "@/lib/quantity";
import { z } from "zod";

// Mirrors the backend DTOs in clarix-backend/src/features/request; the server stays authoritative.
const choose = (message: string) => z.string().min(1, message);

const target = z
  .string()
  .trim()
  .regex(QUANTITY_PATTERN, "Enter a number with at most 3 decimal places")
  .refine((v) => /[1-9]/.test(v), "Enter a target above 0");

export const requestItemSchema = z.object({
  categoryId: choose("Choose a category"),
  unit: choose("Choose a unit"),
  targetQuantity: target,
  description: z.string().trim().min(1, "Describe what is needed").max(1000, "Use 1000 characters or fewer"),
});

const details = {
  title: z.string().trim().min(1, "Enter a title").max(200, "Use 200 characters or fewer"),
  description: z.string().trim().min(1, "Describe the need").max(4000, "Use 4000 characters or fewer"),
  locationId: choose("Choose a place"),
};

export const createRequestSchema = z.object({
  ...details,
  requester: z.enum(["MEMBER", "ORGANIZATION"]),
  items: z.array(requestItemSchema).min(1, "Add at least one item").max(20, "Up to 20 items"),
});

export const requestDetailsSchema = z.object(details);

export type RequestItemValues = z.input<typeof requestItemSchema>;
export type CreateRequestValues = z.input<typeof createRequestSchema>;
export type CreateRequestOutput = z.output<typeof createRequestSchema>;
export type RequestDetailsValues = z.input<typeof requestDetailsSchema>;
