import { onLive } from "@/lib/api";
import { useEffect, useRef } from "react";

/** Calls fn each time the live stream says this public event changed (a request, a commitment, a mission). */
export function useOnPublicEvent(eventId: string, fn: () => void) {
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useEffect(
    () =>
      onLive("public-event", (message) => {
        if (message.id === eventId) latest.current();
      }),
    [eventId],
  );
}
