import { useCallback, useSyncExternalStore } from "react";

// Whether the section rail (workspace, admin) is folded to icons. Kept in localStorage so it survives page changes
// and reloads; open while rendering on the server.

const KEY = "clarix:rail-collapsed";
const listeners = new Set<() => void>();

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
};

const read = () => window.localStorage.getItem(KEY) === "1";

export function useRailCollapsed() {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);
  const setCollapsed = useCallback((next: boolean) => {
    window.localStorage.setItem(KEY, next ? "1" : "0");
    for (const listener of listeners) listener();
  }, []);
  return [collapsed, setCollapsed] as const;
}
