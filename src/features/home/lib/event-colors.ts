/** Each active event's colour on the home map and in the transparency flow, by its order: the --event-N tokens. */
export function eventColors(eventIds: string[]): Map<string, string> {
  return new Map(
    eventIds.map((id, index) => [id, `var(--event-${(index % 5) + 1})`]),
  );
}

/** "Kota Bharu, Kuala Krai +2": two towns, then how many more. */
export function areaLabel(areas: string[]): string {
  if (areas.length === 0) return "No places yet";
  return (
    areas.slice(0, 2).join(", ") +
    (areas.length > 2 ? ` +${areas.length - 2}` : "")
  );
}

export const sectionTitle =
  "font-heading text-3xl leading-none font-extrabold text-foreground uppercase";
export const sectionLabel =
  "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";
