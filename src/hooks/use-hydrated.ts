import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False until this component has hydrated. Inside a Suspense boundary, hydration can finish after the
 * session query, so anything rendered from useAuth must treat the session as loading until then.
 */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
