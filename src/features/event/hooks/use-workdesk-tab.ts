import { useCallback, useSyncExternalStore } from "react";

export type WorkdeskTab = "allocation" | "missions";

// The Workdesk tab last open on each event, kept in sessionStorage so leaving the page and coming back shows the
// same tab (2026-12-14). Per browser tab and per event; the first tab while rendering on the server or on a first visit.
// Requests and Allocation became one tab (2026-12-16); a stored "requests" falls back to it.

const key = (eventId: string) => `clarix:workdesk-tab:${eventId}`;
const listeners = new Set<() => void>();

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
};

export const isWorkdeskTab = (value: string | null): value is WorkdeskTab =>
  value === "allocation" || value === "missions";

export function useWorkdeskTab(eventId: string) {
  const tab = useSyncExternalStore(
    subscribe,
    () => {
      const stored = window.sessionStorage.getItem(key(eventId));
      return isWorkdeskTab(stored) ? stored : "allocation";
    },
    () => "allocation" as const,
  );
  const setTab = useCallback(
    (next: WorkdeskTab) => {
      window.sessionStorage.setItem(key(eventId), next);
      for (const listener of listeners) listener();
    },
    [eventId],
  );
  return [tab, setTab] as const;
}
