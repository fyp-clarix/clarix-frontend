"use client";

import { OrgLink } from "@/components/display/org-link";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { Button } from "@/components/ui/button";
import { StatusLabel } from "@/features/event/components/status-label";
import type { Mission } from "@/lib/api";
import { plural } from "@/lib/quantity";
import { ArrowRightIcon, ImageIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { MISSION_STATUS, PROOF_LABEL } from "../../constants";
import { portion } from "../../lib/units";
import { volunteerCount } from "../../lib/volunteers";
import { useRequestMissions } from "../../queries/missions";
import { CancelPortionDialog } from "../dialogs/cancel-portion-dialog";

/**
 * Under one request item on its page: the organizations' portions of it, each with its state and proof, and Cancel
 * when the viewer may cancel. All items share one fetch of the request's missions.
 */
export function RequestPortions({
  requestId,
  itemId,
}: {
  requestId: string;
  itemId: string;
}) {
  const missions = useRequestMissions(requestId);
  const [cancelling, setCancelling] = useState<Mission | null>(null);
  const portions =
    missions.data?.items.filter((m) => m.item.id === itemId) ?? [];

  if (!portions.length) return null;

  return (
    <div className="grid gap-1 border-t border-border pt-2.5">
      <span className="font-mono text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
        Portions
      </span>
      <ul className="divide-y divide-dashed divide-border">
        {portions.map((m) => (
          <li
            key={m.id}
            className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 py-2 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
          >
            <EntityAvatar
              url={m.contributor.logoUrl}
              id={m.contributor.id}
              name={m.contributor.name}
              size={26}
              kind="organization"
            />
            <span className="grid min-w-0 gap-0.5">
              <OrgLink
                id={m.contributor.id}
                className="truncate text-sm font-medium text-foreground"
              >
                {m.contributor.name}
              </OrgLink>
              <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                {m.completion ? (
                  <>
                    <ImageIcon className="size-3.5" aria-hidden="true" />
                    Proof · {plural(m.completion.photoCount, "photo")}
                    <span className="rounded-full border border-dashed border-border px-2 font-mono text-[10.5px]">
                      {PROOF_LABEL}
                    </span>
                  </>
                ) : m.status === "CANCELLED" ? (
                  m.commitment.cancellationReason
                ) : (
                  volunteerCount(m)
                )}
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 max-sm:col-start-2">
              <span className="font-mono text-sm whitespace-nowrap tabular-nums">
                {portion(m.commitment.acceptedQuantity, m.item.unit)}
              </span>
              <StatusLabel status={MISSION_STATUS[m.status]} />
              {m.viewer.canCancel && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 rounded-sm text-destructive"
                  onClick={() => setCancelling(m)}
                >
                  Cancel
                </Button>
              )}
              <Link
                href={`/missions/${m.id}`}
                className="inline-flex items-center gap-1 text-sm underline decoration-border underline-offset-4 hover:decoration-foreground"
              >
                View
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </span>
          </li>
        ))}
      </ul>
      <CancelPortionDialog
        missionId={cancelling?.id ?? null}
        portion={
          cancelling
            ? portion(
                cancelling.commitment.acceptedQuantity,
                cancelling.item.unit,
              )
            : ""
        }
        contributor={cancelling?.contributor.name ?? ""}
        onClose={() => setCancelling(null)}
      />
    </div>
  );
}
