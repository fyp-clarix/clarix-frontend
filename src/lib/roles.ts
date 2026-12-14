import type { MembershipRole } from "@/lib/api";

/**
 * Whether an organization role may do something allowed for `allowed`. The organization's ORG_ADMIN may do
 * everything any role of its organization may (2026-12-14 decision), as the backend enforces.
 */
export const roleAllows = (role: MembershipRole | null | undefined, allowed: readonly MembershipRole[]): boolean =>
  role != null && (role === "ORG_ADMIN" || allowed.includes(role));
