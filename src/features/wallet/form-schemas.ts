import {
  FIAT_PATTERN,
  isPositive,
  TOKEN_PATTERN,
  TOKEN_SYMBOL,
} from "@/lib/token-amount";
import { z } from "zod";

// Mirrors the backend DTOs in clarix-backend/src/features/payment; the server stays authoritative.

export const addFundsSchema = z.object({
  fiatAmount: z
    .string()
    .trim()
    .regex(FIAT_PATTERN, "Enter an amount with at most 2 decimal places")
    .refine(isPositive, "Enter an amount above 0"),
});

/** The balance limit depends on the wallet, so the dialog checks it on submit. */
export const withdrawSchema = z.object({
  tokenAmount: z
    .string()
    .trim()
    .regex(
      TOKEN_PATTERN,
      `Enter an amount of ${TOKEN_SYMBOL} with at most 18 decimal places`,
    )
    .refine(isPositive, "Enter an amount above 0"),
});

export type AddFundsValues = z.input<typeof addFundsSchema>;
export type WithdrawValues = z.input<typeof withdrawSchema>;
