import { QUANTITY_PATTERN } from "@/lib/quantity";
import { isPositive } from "@/lib/token-amount";
import { z } from "zod";

// Mirrors the backend's donate DTO: a funds target's TRNSK, up to 3 decimal places. The upper limit depends on the
// wallet and the item, so the dialog checks it on submit.
export const donateSchema = z.object({
  amount: z
    .string()
    .trim()
    .regex(QUANTITY_PATTERN, "Enter an amount with at most 3 decimal places")
    .refine(isPositive, "Enter an amount above 0"),
});

export type DonateValues = z.input<typeof donateSchema>;
