"use client";

import { onLive, queryKeys, type NotificationPush } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

/** No live push for suggestions: a RECOMMENDATION_READY notification is the cue to read them again. */
export function useSuggestionRefresh() {
  const qc = useQueryClient();
  useEffect(
    () =>
      onLive("notification", ({ data }) => {
        if (
          (data as NotificationPush).notification?.type ===
          "RECOMMENDATION_READY"
        )
          void qc.invalidateQueries({ queryKey: queryKeys.recommendation.all });
      }),
    [qc],
  );
}
