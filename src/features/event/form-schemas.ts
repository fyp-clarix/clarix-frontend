import { z } from "zod";

// Mirrors the backend DTOs in clarix-backend/src/features/event; the server stays authoritative.

export const createEventSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a title")
    .max(200, "Use 200 characters or fewer"),
  // Empty means no description, which the API takes as null.
  description: z
    .string()
    .trim()
    .max(2000, "Use 2000 characters or fewer")
    .transform((v) => (v === "" ? null : v)),
});

export const inviteOrganizationSchema = z.object({
  organizationId: z.string().min(1, "Choose an organization"),
});

export type CreateEventValues = z.input<typeof createEventSchema>;
export type CreateEventOutput = z.output<typeof createEventSchema>;
export type InviteOrganizationValues = z.input<typeof inviteOrganizationSchema>;
