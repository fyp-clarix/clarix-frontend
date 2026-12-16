import type { AgentAction } from "@/lib/api";

export type ActionGroup = {
  /** The event's id, or "general". */
  key: string;
  event: AgentAction["event"];
  items: AgentAction[];
};

/**
 * One page of the history, split by event in the order the events first appear (the list is newest first, so the
 * event touched most recently leads). Changes that belong to no event form the "General" group.
 */
export function groupByEvent(items: AgentAction[]): ActionGroup[] {
  const groups = new Map<string, ActionGroup>();
  for (const item of items) {
    const key = item.event?.id ?? "general";
    const group = groups.get(key) ?? { key, event: item.event, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** An event's page: in the organization's workspace, or the admin's. */
export const eventHref = (eventId: string, orgId?: string) =>
  orgId
    ? `/organizations/${orgId}/workspace/events/${eventId}`
    : `/admin/events/${eventId}`;

/** Where the record a change made is read. */
export function recordLink(
  record: NonNullable<AgentAction["record"]>,
): { label: string; href: string } | null {
  if (record.kind === "MISSION")
    return { label: "Open mission", href: `/missions/${record.id}` };
  if (record.kind === "APPEAL")
    return { label: "Open appeal", href: `/appeals/${record.id}` };
  return record.eventId
    ? {
        label: "Open request",
        href: `/events/${record.eventId}?request=${record.id}`,
      }
    : null;
}
