"use client";

import { agentApi, queryKeys } from "@/lib/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

/** Opening the list twice in quick succession works the matches out once. */
const EVERY = 30_000;
const last = new Map<string, number>();

/**
 * Allocation and volunteer suggestions are no longer worked out in the background (2026-12-16): they are computed when
 * someone opens the list, so what it shows is current. Runs on mount, then reads the list again; `refresh` does it on
 * demand. Failing is quiet: the list still shows what is stored (review flags, earlier decisions).
 */
export function useFreshSuggestions(eventId?: string) {
  const qc = useQueryClient();
  const { mutate, isPending } = useMutation({
    mutationFn: () => agentApi.refreshRecommendations(eventId),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.recommendation.all }),
    // Not a reviewer, or the agents are away: nothing new to show.
    onError: () => {},
  });

  useEffect(() => {
    const key = eventId ?? "all";
    const now = Date.now();
    if (now - (last.get(key) ?? 0) < EVERY) return;
    last.set(key, now);
    mutate();
  }, [eventId, mutate]);

  return { refreshing: isPending, refresh: () => mutate() };
}
