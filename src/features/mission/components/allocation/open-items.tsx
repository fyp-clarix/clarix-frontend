"use client";

import { CategoryChip } from "@/components/display/category-chip";
import { Button } from "@/components/ui/button";
import { ItemProgress } from "@/features/request/components/item-progress";
import type { EventAssignment, EventDetail, ProposeAssignmentBody, PublicEventDetail } from "@/lib/api";
import { HourglassIcon, MapPinIcon, PackagePlusIcon, PackageXIcon, UserPlusIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { eventStock, isAllocatable, matchingStock, pendingByItem } from "../../lib/allocation";
import { portion } from "../../lib/units";
import { useProposeAssignment } from "../../queries/allocation";
import { AllocateDialog, type AllocationTarget } from "../dialogs/allocate-dialog";
import { RowList } from "../list-state";
import { Pager } from "@/components/table/pager";

// Shown 5 at a time, like the rest of Allocation.
const PAGE = 5;

type OpenItemsProps = {
  orgId: string;
  eventId: string;
  needs: PublicEventDetail;
  event: EventDetail;
  proposals: EventAssignment[];
  canAllocate: boolean;
};

/** Goods and service items that still need something, each with Allocate stock or Allocate service for the lead. */
export function OpenItems({ orgId, eventId, needs, event, proposals, canAllocate }: OpenItemsProps) {
  const propose = useProposeAssignment(orgId, eventId);
  const [target, setTarget] = useState<AllocationTarget | null>(null);
  const [page, setPage] = useState(1);
  const stock = eventStock(event);
  const pending = pendingByItem(proposals);
  const rows = needs.requests.flatMap((request) => request.items.filter(isAllocatable).map((item) => ({ request, item })));
  const shownPage = Math.min(page, Math.max(1, Math.ceil(rows.length / PAGE)));

  async function allocate(body: ProposeAssignmentBody) {
    const created = await propose.mutateAsync(body);
    toast.success(`Allocation sent to ${created.stock.owner.name} for acceptance.`);
  }

  if (!rows.length) {
    return <p className="rounded-sm border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">Every goods and service item in this event is covered.</p>;
  }

  return (
    <>
      <RowList>
        {rows.slice((shownPage - 1) * PAGE, shownPage * PAGE).map(({ request, item }) => {
          const fits = matchingStock(item, stock);
          const waiting = pending.get(item.id);
          const service = item.type === "SERVICE";
          return (
            <li key={item.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2.5 px-4 py-3.5 md:grid-cols-[auto_minmax(0,1fr)_15rem_11rem]">
              <CategoryChip code={item.category.code} />
              <div className="grid min-w-0 gap-0.5">
                <span className="text-sm font-semibold text-foreground">{item.description}</span>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                  <span className="truncate">{request.title}</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPinIcon className="size-3.5" aria-hidden="true" />
                    {request.location.area ?? request.location.name}
                  </span>
                </span>
                {waiting && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-primary">
                    <HourglassIcon className="size-3.5" aria-hidden="true" />
                    {portion(waiting, item.unit)} waiting for the owner to accept
                  </span>
                )}
              </div>
              <div className="max-md:col-start-2">
                <ItemProgress progress={item.progress} target={item.targetQuantity} unit={item.unit} />
              </div>
              <div className="max-md:col-start-2 md:justify-self-end">
                {!fits.length ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <PackageXIcon className="size-3.5" aria-hidden="true" />
                    No matching {service ? "help" : "stock"} in this event
                  </span>
                ) : canAllocate ? (
                  <Button size="sm" className="rounded-sm" onClick={() => setTarget({ item, requestTitle: request.title, place: request.location.area ?? request.location.name })}>
                    {service ? <UserPlusIcon aria-hidden="true" /> : <PackagePlusIcon aria-hidden="true" />}
                    {service ? "Allocate service" : "Allocate stock"}
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </RowList>
      <Pager page={shownPage} pageSize={PAGE} total={rows.length} onPage={setPage} />
      <AllocateDialog target={target} stock={stock}orgId={orgId} onClose={() => setTarget(null)} onSubmit={allocate} />
    </>
  );
}
