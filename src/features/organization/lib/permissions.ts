import type { MembershipRole } from "@/lib/api";

// Convenience only: these hide controls, and the backend enforces every rule.
export const canManageMembers = (role: MembershipRole) => role === "ORG_ADMIN";
export const canEditInventory = (role: MembershipRole) => role !== "STAFF";
