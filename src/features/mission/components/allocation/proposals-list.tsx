"use client";

import { LiveFlashLi } from "@/components/display/live-flash-li";
import { CategoryChip } from "@/components/display/category-chip";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { Button } from "@/components/ui/button";
import { StatusLabel } from "@/features/event/components/status-label";
import { errorMessage, type EventAssignment } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { ASSIGNMENT_STATUS } from "../../constants";
import { portion } from "../../lib/units";
import { useWithdrawAssignment } from "../../queries/allocation";
import { ConfirmDialog } from "../dialogs/confirm-dialog";
import { RowList } from "../list-state";

type ProposalsListProps = {
  orgId: string;
  eventId: string;
  proposals: EventAssignment[];
  busy: boolean;
  canWithdraw: boolean;
};

/** The lead's proposals in one status. A proposal still waiting can be withdrawn; an accepted one links to its mission. */
export function ProposalsList({ orgId, eventId, proposals, busy, canWithdraw }: ProposalsListProps) {
  const withdraw = useWithdrawAssignment(orgId, eventId);
  const [withdrawing, setWithdrawing] = useState<EventAssignment | null>(null);

  async function confirm() {
    if (!withdrawing) return;
    try {
      await withdraw.mutateAsync(withdrawing.id);
      toast.success("Proposal withdrawn.");
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't withdraw. Try again."));
    } finally {
      setWithdrawing(null);
    }
  }

  return (
    <>
      <RowList busy={busy}>
        {proposals.map((p) => (
          <LiveFlashLi key={p.id} value={`${p.status}:${p.missionId}`} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2 px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            <CategoryChip code={p.item.category.code} />
            <div className="grid min-w-0 gap-0.5">
              <span className="truncate text-sm font-semibold text-foreground">{p.item.description}</span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <EntityAvatar url={p.stock.owner.logoUrl} id={p.stock.owner.id} name={p.stock.owner.name} size={16} kind="organization" />
                  <span className="truncate">{p.stock.owner.name}</span>
                </span>
                <span>{p.stock.inventory.name}</span>
                <span className="font-mono tabular-nums">{dateFormat.format(new Date(p.createdAt))}</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 max-sm:col-start-2">
              <span className="font-mono text-sm whitespace-nowrap tabular-nums">{portion(p.quantity, p.item.unit)}</span>
              <StatusLabel status={ASSIGNMENT_STATUS[p.status]} />
              {p.status === "PROPOSED" && canWithdraw && (
                <Button size="sm" variant="outline" className="rounded-sm" onClick={() => setWithdrawing(p)}>
                  Withdraw
                </Button>
              )}
              {p.missionId && (
                <Link href={`/missions/${p.missionId}`} className="inline-flex items-center gap-1 text-sm underline decoration-border underline-offset-4 hover:decoration-foreground">
                  Mission
                  <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </LiveFlashLi>
        ))}
      </RowList>
      <ConfirmDialog
        open={withdrawing !== null}
        title="Withdraw this proposal?"
        description={`${withdrawing?.stock.owner.name ?? "The owner"} hasn't decided yet. Withdrawing takes it off their To decide list.`}
        confirmLabel="Withdraw"
        destructive
        pending={withdraw.isPending}
        onClose={() => setWithdrawing(null)}
        onConfirm={confirm}
      />
    </>
  );
}
