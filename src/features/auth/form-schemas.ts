import { z } from "zod";

// Mirrors clarix-backend/src/common/schemas.ts; the server stays authoritative.
const email = z.string().trim().pipe(z.email("Enter a valid email address"));

// E.164, e.g. +60123456789. Empty means no phone.
const PHONE = /^\+[1-9][0-9]{6,14}$/;

export const loginSchema = z.object({
  email,
  // Length is not checked here: any failed sign-in gets the same generic message.
  password: z.string().min(1, "Enter your password"),
});

export const registerSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Enter your name")
    .max(100, "Use 100 characters or fewer"),
  email,
  password: z
    .string()
    .min(12, "Use at least 12 characters")
    .max(128, "Use 128 characters or fewer"),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || PHONE.test(v),
      "Use the international format, e.g. +60123456789",
    ),
});

export type LoginValues = z.input<typeof loginSchema>;
export type RegisterValues = z.input<typeof registerSchema>;
