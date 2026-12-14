import type { EventDetail } from "@/lib/api";

// One colour per organization in an event, the same on the missions map and in Allocation.

export const ORG_COLORS = [
  "#3f6f9a",
  "#b5603f",
  "#5d8a4e",
  "#8a5a8c",
  "#b8902f",
  "#2f8a8a",
  "#a04a5a",
  "#5e5eb0",
] as const;

export type EventOrganization =
  EventDetail["participations"][number]["organization"];

/** The organizations taking part, lead first: their order fixes each one's colour. */
export const takingPart = (event: EventDetail): EventOrganization[] =>
  event.participations
    .filter((p) => p.status === "ACTIVE")
    .sort((a, b) => Number(b.role === "LEAD") - Number(a.role === "LEAD"))
    .map((p) => p.organization);

/** Colour lookup for organizations in this order; an unknown one gets the first colour. */
export function orgColors(
  organizations: { id: string }[],
): (id: string) => string {
  const colors = new Map(
    organizations.map((org, i) => [org.id, ORG_COLORS[i % ORG_COLORS.length]]),
  );
  return (id) => colors.get(id) ?? ORG_COLORS[0];
}
