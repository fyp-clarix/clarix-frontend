"use client";

import { LiveFlashLi } from "@/components/display/live-flash-li";
import { CategoryChip } from "@/components/display/category-chip";
import { Button } from "@/components/ui/button";
import { errorMessage, type EventAssignment } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { CalendarRangeIcon, CheckIcon, PackageIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { portion } from "../../lib/units";
import { useAcceptAssignment, useRejectAssignment } from "../../queries/allocation";
import { ConfirmDialog } from "../dialogs/confirm-dialog";
import { RowList } from "../list-state";

type Decision = { proposal: EventAssignment; choice: "accept" | "reject" };

/** The owner's proposals still waiting. Accept and Reject are for its lead coordinators and coordinators. */
export function ProposalsToDecide({ orgId, proposals, busy, canDecide }: { orgId: string; proposals: EventAssignment[]; busy: boolean; canDecide: boolean }) {
  const accept = useAcceptAssignment(orgId);
  const reject = useRejectAssignment(orgId);
  const [deciding, setDeciding] = useState<Decision | null>(null);
  const pending = accept.isPending || reject.isPending;

  async function confirm() {
    if (!deciding) return;
    const { proposal, choice } = deciding;
    try {
      if (choice === "accept") {
        await accept.mutateAsync(proposal.id);
        toast.success("Accepted. The mission is ready for your volunteers.");
      } else {
        await reject.mutateAsync(proposal.id);
        toast.success("Allocation rejected.");
      }
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't record your decision. Try again."));
    } finally {
      setDeciding(null);
    }
  }

  const shown = deciding?.proposal;
  return (
    <>
      <RowList busy={busy}>
        {proposals.map((p) => (
          <LiveFlashLi key={p.id} value={`${p.status}:${p.stock.remainingQuantity}`} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2 px-4 py-3.5 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            <CategoryChip code={p.item.category.code} />
            <div className="grid min-w-0 gap-1">
              <span className="text-sm font-semibold text-foreground">
                {p.item.description} <span className="font-normal text-muted-foreground">for</span> {p.item.request.title}
              </span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <CalendarRangeIcon className="size-3.5" aria-hidden="true" />
                  {p.event.title}
                </span>
                <span>Proposed by the lead · {dateFormat.format(new Date(p.createdAt))}</span>
              </span>
              <span className="inline-flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <PackageIcon className="size-3.5" aria-hidden="true" />
                  Our stock: {p.stock.inventory.name}
                </span>
                <span className="font-mono tabular-nums">{portion(p.stock.remainingQuantity, p.stock.inventory.unit)} left in the event</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 max-sm:col-start-2">
              <span className="font-mono text-sm font-semibold whitespace-nowrap tabular-nums">{portion(p.quantity, p.item.unit)}</span>
              {canDecide ? (
                <>
                  <Button size="sm" variant="outline" className="rounded-sm" onClick={() => setDeciding({ proposal: p, choice: "reject" })}>
                    Reject
                  </Button>
                  <Button size="sm" className="rounded-sm" onClick={() => setDeciding({ proposal: p, choice: "accept" })}>
                    <CheckIcon aria-hidden="true" />
                    Accept
                  </Button>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">Coordinators decide</span>
              )}
            </div>
          </LiveFlashLi>
        ))}
      </RowList>
      <ConfirmDialog
        open={deciding !== null}
        title={deciding?.choice === "reject" ? "Reject this allocation?" : "Accept this allocation?"}
        description={
          deciding?.choice === "reject"
            ? "The lead can propose a different quantity or another organization's stock."
            : `${shown ? portion(shown.quantity, shown.item.unit) : ""} of ${shown?.stock.inventory.name ?? "your stock"} leave your organization's stock in this event and become a mission for "${shown?.item.request.title ?? ""}". You then offer it to your volunteers.`
        }
        confirmLabel={deciding?.choice === "reject" ? "Reject" : "Accept and create mission"}
        destructive={deciding?.choice === "reject"}
        pending={pending}
        onClose={() => setDeciding(null)}
        onConfirm={confirm}
      />
    </>
  );
}
