"use client";

import { copilotApi, queryKeys } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

export function useThreads(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.copilot.threads(),
    queryFn: copilotApi.listThreads,
    enabled,
  });
}

export function useMessages(threadId: string | null) {
  return useQuery({
    queryKey: queryKeys.copilot.messages(threadId ?? ""),
    queryFn: () => copilotApi.listMessages(threadId!),
    enabled: !!threadId,
  });
}

/** A card's live state, read only while it has no answer in the history. */
export function useAction(actionId: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.copilot.action(actionId),
    queryFn: () => copilotApi.getAction(actionId),
    enabled,
    // A pending card expires 15 minutes after it was made; check again now and then.
    refetchInterval: (q) =>
      q.state.data?.status === "PENDING" ? 60_000 : false,
  });
}
