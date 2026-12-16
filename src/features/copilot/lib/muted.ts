// Nudges the user waved away, so Sirius doesn't ask the same thing again. Kept for the tab's lifetime only: a reload
// forgets them. "Not now" mutes for the session; a nudge that simply timed out comes back after a while.

const SESSION = Number.POSITIVE_INFINITY;
/** How long an unanswered nudge stays away. */
export const IGNORED_FOR = 5 * 60_000;
/** How long "Quiet for an hour" lasts. */
export const QUIET_FOR = 60 * 60_000;

const muted = new Map<string, number>();
let quietUntil = 0;

export function mute(key: string, forMs: number = SESSION) {
  muted.set(key, forMs === SESSION ? SESSION : Date.now() + forMs);
}

/** The keys still muted, newest last, for the next signal (the server never offers these). */
export function mutedKeys(now: number = Date.now()): string[] {
  for (const [key, until] of muted) if (until <= now) muted.delete(key);
  return [...muted.keys()].slice(-50);
}

export function isMuted(key: string, now: number = Date.now()): boolean {
  return (muted.get(key) ?? 0) > now;
}

export function beQuiet(forMs: number = QUIET_FOR) {
  quietUntil = Date.now() + forMs;
}
export function speakAgain() {
  quietUntil = 0;
}
export const isQuiet = (now: number = Date.now()) => now < quietUntil;
