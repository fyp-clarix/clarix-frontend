import { QUANTITY_PATTERN } from "@/lib/quantity";
import { z } from "zod";

// Mirrors the backend DTOs in clarix-backend/src/features/mission; the server stays authoritative.

/** The upper limit depends on the picked stock, so the dialog checks it on submit (see lib/allocation.ts). */
export const allocateSchema = z.object({
  stockContributionId: z.string().min(1, "Pick whose stock to use"),
  quantity: z
    .string()
    .trim()
    .regex(QUANTITY_PATTERN, "Enter a number with at most 3 decimal places")
    .refine((v) => /[1-9]/.test(v), "Enter a quantity above 0"),
});

export const cancelSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, "Say why this portion won't go ahead")
    .max(1000, "Use 1000 characters or fewer"),
});

export const offerSchema = z.object({
  membershipId: z.string().min(1, "Pick a member"),
});

export type AllocateValues = z.input<typeof allocateSchema>;
export type CancelValues = z.input<typeof cancelSchema>;
export type OfferValues = z.input<typeof offerSchema>;
