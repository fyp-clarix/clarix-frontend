"use client";

import { Button } from "@/components/ui/button";
import type { ProposeAssignmentBody, PublicRequestItem } from "@/lib/api";
import { PackagePlusIcon } from "lucide-react";
import { useState } from "react";
import { eventStock, isAllocatable } from "../../lib/allocation";
import { useMissionToast } from "../../hooks/use-mission-toast";
import { useEventStock, useProposeAssignment } from "../../queries/allocation";
import {
  AllocateDialog,
  type AllocationTarget,
} from "../dialogs/allocate-dialog";

type Props = {
  orgId: string;
  eventId: string;
  item: PublicRequestItem;
  requestTitle: string;
  place: string;
  /** Offer only the allocator's own stock: a participant commits its own, never proposes another's (2026-12-14). */
  ownStockOnly?: boolean;
};

/**
 * "Allocate" on one request item, for the event lead's lead coordinators wherever the item is shown (the event page's
 * request window). Opens the same dialog as Allocation in the workspace; the stock's owner still accepts. The caller
 * decides who may see it; the backend enforces it.
 */
export function AllocateItemButton(props: Props) {
  const [open, setOpen] = useState(false);
  const allocatable = isAllocatable(props.item);
  // An open dialog stays while it finishes, even if the item has just become fully covered by this allocation.
  if (!allocatable && !open) return null;
  return (
    <>
      {allocatable && (
        <Button
          size="sm"
          variant="outline"
          className="rounded-sm"
          onClick={() => setOpen(true)}
        >
          <PackagePlusIcon aria-hidden="true" />
          {props.item.type === "SERVICE" ? "Allocate service" : "Allocate"}
        </Button>
      )}
      {open && <AllocatePanel {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

// Loads the event's declared stock only once the button is used.
function AllocatePanel({
  orgId,
  eventId,
  item,
  requestTitle,
  place,
  ownStockOnly,
  onClose,
}: Props & { onClose: () => void }) {
  const stock = useEventStock(eventId);
  const propose = useProposeAssignment(orgId, eventId);
  const missionToast = useMissionToast();
  // Fixed when the dialog opens: the dialog resets its form whenever its target changes, and the request data
  // refreshes while an allocation is being sent, so a fresh object each render would wipe the form and its loader.
  const [opened] = useState<AllocationTarget>(() => ({
    item,
    requestTitle,
    place,
  }));
  const target = stock.data ? opened : null;

  async function allocate(body: ProposeAssignmentBody) {
    const created = await propose.mutateAsync(body);
    missionToast(
      created.missionId
        ? "Committed. The mission is ready for your volunteers."
        : `Allocation sent to ${created.stock.owner.name} for acceptance.`,
      created.missionId,
    );
  }

  return (
    <AllocateDialog
      target={target}
      stock={
        stock.data
          ? eventStock(stock.data).filter(
              (s) => !ownStockOnly || s.owner.id === orgId,
            )
          : []
      }
      orgId={orgId}
      onClose={onClose}
      onSubmit={allocate}
    />
  );
}
