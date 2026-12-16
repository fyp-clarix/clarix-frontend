"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { toast } from "sonner";

/**
 * The success toast for an action that created a mission (committing own stock, accepting a proposal): the message,
 * with a button that opens the mission. Without a mission id it is a plain success toast.
 */
export function useMissionToast() {
  const router = useRouter();
  return useCallback(
    (message: string, missionId?: string | null) => {
      toast.success(
        message,
        missionId
          ? {
              duration: 8000,
              action: {
                label: "Open mission",
                onClick: () => router.push(`/missions/${missionId}`),
              },
            }
          : undefined,
      );
    },
    [router],
  );
}
