"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { BackLink } from "@/components/layout/back-link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { StatusLabel } from "@/features/event/components/status-label";
import { RequestPortions } from "@/features/mission/components/missions/request-portions";
import { ApiError, type AddItemBody, type RequestItem, type UpdateItemBody, type UpdateRequestBody } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { LockIcon, MapPinIcon, PencilIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { REQUEST_LIMITS, REQUEST_STATUS } from "../../constants";
import { isRequester, lockedReason } from "../../lib/permissions";
import { useAddItem, useRequest, useUpdateItem, useUpdateRequest } from "../../queries";
import { ItemRow } from "../item-row";
import { ItemDialog } from "./item-dialog";
import { RequestDetailsDialog } from "./request-details-dialog";

const label = "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

/** /requests/[requestId]: one request for its requester to manage, and for its organization's members to read. */
export function RequestManageView() {
  const { requestId } = useParams<{ requestId: string }>();
  const { account } = useAuth();
  const request = useRequest(requestId);
  const updateRequest = useUpdateRequest(requestId);
  const addItem = useAddItem(requestId);
  const updateItem = useUpdateItem(requestId);
  const [editingDetails, setEditingDetails] = useState(false);
  const [itemDialog, setItemDialog] = useState<{ item: RequestItem | null } | null>(null);

  if (request.isLoading) {
    return (
      <main className="mx-auto grid w-full max-w-3xl flex-1 content-start gap-4 px-5 pt-26 pb-16" aria-busy="true">
        <Skeleton className="h-12 w-96 max-w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
      </main>
    );
  }

  if (request.isError || !request.data) {
    const missing = request.error instanceof ApiError && request.error.status === 404;
    return (
      <main className="mx-auto grid w-full max-w-md flex-1 content-start gap-3 px-5 pt-26 pb-16">
        <BackLink fallback="/requests" label="My requests" className="-ml-0.5 justify-self-start" />
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">{missing ? "Request not found" : "Couldn't load this request"}</h1>
        {missing ? (
          <p className="text-sm text-muted-foreground">It doesn&apos;t exist, or it isn&apos;t yours. Every request is visible on its event&apos;s public page.</p>
        ) : (
          <Button variant="outline" size="sm" className="justify-self-start rounded-sm" onClick={() => request.refetch()}>
            Retry
          </Button>
        )}
      </main>
    );
  }

  const data = request.data;
  const locked = lockedReason(data);
  const canEdit = isRequester(data, account) && locked === null;
  const isOrganization = data.requester.type === "ORGANIZATION";
  const back =
    isOrganization && account?.membership?.organizationId === data.requester.organization?.id
      ? { href: `/organizations/${data.requester.organization!.id}/workspace/requests`, label: "Requests" }
      : { href: "/requests", label: "My requests" };

  async function saveDetails(body: UpdateRequestBody) {
    await updateRequest.mutateAsync(body);
    toast.success("Request saved");
  }

  async function add(body: AddItemBody) {
    await addItem.mutateAsync(body);
    toast.success("Item added");
  }

  async function update(item: RequestItem, body: UpdateItemBody) {
    await updateItem.mutateAsync({ itemId: item.id, body });
    toast.success("Item saved");
  }

  return (
    <main className="mx-auto grid w-full max-w-3xl flex-1 content-start gap-6 px-5 pt-26 pb-16">
      <BackLink fallback={back.href} label={back.label} className="-ml-0.5 justify-self-start" />

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <StatusLabel status={REQUEST_STATUS[data.status]} />
            <Link href={`/events/${data.event.id}`} className="truncate font-mono text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              {data.event.title}
            </Link>
          </div>
          <h1 className="mt-2 font-heading text-[clamp(2rem,5vw,3rem)] leading-[0.95] font-extrabold text-balance text-foreground uppercase">{data.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <MapPinIcon className="size-3.5" aria-hidden="true" />
              {data.location.name}
            </span>
            <span>{isOrganization ? `For ${data.requester.organization?.name}` : "Your request as a member"}</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums">
              <EntityAvatar url={data.submittedBy.avatarUrl} id={data.submittedBy.id} name={data.submittedBy.displayName} size={18} />
              by {data.submittedBy.displayName} · {dateFormat.format(new Date(data.createdAt))}
            </span>
          </p>
        </div>
        {canEdit && (
          <Button variant="outline" className="h-10 rounded-sm px-4" onClick={() => setEditingDetails(true)}>
            <PencilIcon aria-hidden="true" />
            Edit request
          </Button>
        )}
      </header>

      {locked && (
        <p className="flex items-center gap-2 rounded-sm border border-border bg-muted/50 px-3.5 py-2.5 text-sm text-muted-foreground">
          <LockIcon className="size-4 shrink-0" aria-hidden="true" />
          {locked}
        </p>
      )}

      <section aria-label="Description" className="grid gap-1.5">
        <span className={label}>What is needed</span>
        <p className="text-sm whitespace-pre-line text-foreground">{data.description}</p>
        <p className="text-xs text-muted-foreground">{data.location.publicAddress}</p>
      </section>

      <section aria-labelledby="items-heading" className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="items-heading" className="font-heading text-2xl leading-none font-extrabold text-foreground uppercase">
            Items
          </h2>
          {canEdit && data.items.length < REQUEST_LIMITS.items && (
            <Button variant="outline" size="sm" className="rounded-sm" onClick={() => setItemDialog({ item: null })}>
              <PlusIcon aria-hidden="true" />
              Add item
            </Button>
          )}
        </div>
        <ul className="divide-y divide-border rounded-sm border border-border bg-card p-4 sm:p-5">
          {data.items.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              action={
                canEdit &&
                item.status === "OPEN" && (
                  <Button variant="ghost" size="sm" className="shrink-0 rounded-sm" onClick={() => setItemDialog({ item })} aria-label={`Edit ${item.description}`}>
                    {item.hasContribution && <LockIcon className="text-muted-foreground" aria-label="Has a contribution" />}
                    Edit
                  </Button>
                )
              }
            >
              {item.type !== "FUNDS" && <RequestPortions requestId={requestId} itemId={item.id} />}
            </ItemRow>
          ))}
        </ul>
      </section>

      {canEdit && (
        <>
          <RequestDetailsDialog open={editingDetails} request={data} onClose={() => setEditingDetails(false)} onSubmit={saveDetails} />
          <ItemDialog open={itemDialog !== null} item={itemDialog?.item ?? null} requester={data.requester} onClose={() => setItemDialog(null)} onAdd={add} onUpdate={update} />
        </>
      )}
    </main>
  );
}
