export const dateFormat = new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short", year: "numeric" });

/** "25 Nov 2026, 2:05 pm": for money movements, where the time of day matters. */
export const dateTimeFormat = new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
