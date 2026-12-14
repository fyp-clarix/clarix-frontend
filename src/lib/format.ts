export const dateFormat = new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short", year: "numeric" });

/** "25 Nov 2026, 2:05 pm": for money movements, where the time of day matters. */
export const dateTimeFormat = new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** "just now", "5 min ago", "3 h ago", "yesterday", then the date. */
export function timeAgo(iso: string, now: number): string {
  const mins = Math.floor((now - Date.parse(iso)) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  if (hours < 48) return "yesterday";
  return new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short" }).format(new Date(iso));
}

/**
 * "REQ-3F9A1C": a short, readable request ID for lists and matrices. Request IDs are UUIDv7, whose leading digits are
 * a timestamp shared by requests made together, so the tail (random) is the part that tells them apart.
 */
export const requestRef = (id: string) => `REQ-${id.replaceAll("-", "").slice(-6).toUpperCase()}`;
