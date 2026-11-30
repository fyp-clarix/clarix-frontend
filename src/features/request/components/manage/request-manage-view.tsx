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
import { ArrowRightIcon, LockIcon, MapPinIcon, PencilIcon, PlusIcon } from "lucide-react";
import { toMilli } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { REQUEST_LIMITS, REQUEST_STATUS } from "../../constants";
import { isRequester, lockedReason } from "../../lib/permissions";
import { requestShares } from "../../lib/progress";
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
      <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-4 px-5 pt-26 pb-16" aria-busy="true">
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

  const shares = requestShares(data.items);
  const anyHelp = data.items.some((item) => item.hasContribution || toMilli(item.progress.committedQuantity) > BigInt(0) || toMilli(item.progress.completedQuantity) > BigInt(0));
  const moving = data.items.some((item) => toMilli(item.progress.committedQuantity) > BigInt(0));
  const met = data.status === "TARGET_MET";
  const journey = [
    { label: "Published", detail: dateFormat.format(new Date(data.createdAt)), fill: 100 },
    { label: "Help offered", detail: anyHelp ? "Someone is helping" : "Waiting for help", fill: anyHelp ? 100 : 0 },
    { label: "On the way", detail: moving ? `${shares.committed}% on the way` : met ? "Delivered" : "Nothing moving yet", fill: met ? 100 : moving ? 60 : 0 },
    { label: "Target met", detail: met ? "Every item is met" : `${shares.completed}% so far`, fill: met ? 100 : 0 },
  ];
  const publicHref = data.event ? `/events/${data.event.id}?request=${data.id}` : `/appeals/${data.id}`;
  const ring = 2 * Math.PI * 38;

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-6 px-5 pt-26 pb-16">
      <BackLink fallback={back.href} label={back.label} className="-ml-0.5 justify-self-start" />

      <header className="grid items-end gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-2.5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <StatusLabel status={REQUEST_STATUS[data.status]} />
            {data.event ? (
              <Link href={`/events/${data.event.id}`} className="truncate font-mono text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                {data.event.title}
              </Link>
            ) : (
              <Link href={`/appeals/${data.id}`} className="truncate font-mono text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                Appeal
              </Link>
            )}
            <span className="font-mono text-xs text-muted-foreground">{isOrganization ? `For ${data.requester.organization?.name}` : "Your request as a member"}</span>
          </div>
          <h1 className="font-heading text-[clamp(2.4rem,5.5vw,3.8rem)] leading-[0.92] font-extrabold text-balance text-foreground uppercase">{data.title}</h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <MapPinIcon className="size-3.5" aria-hidden="true" />
              {data.location.name}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums">
              <EntityAvatar url={data.submittedBy.avatarUrl} id={data.submittedBy.id} name={data.submittedBy.displayName} size={18} />
              by {data.submittedBy.displayName} · {dateFormat.format(new Date(data.createdAt))}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-4 rounded-md border border-border bg-card p-4">
          <svg viewBox="0 0 92 92" className="size-21 shrink-0" role="img" aria-label={`${shares.completed}% met`}>
            <circle cx="46" cy="46" r="38" fill="none" stroke="var(--secondary)" strokeWidth="10" />
            <circle cx="46" cy="46" r="38" fill="none" stroke="var(--chart-2)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(ring * shares.completed) / 100} ${ring}`} transform="rotate(-90 46 46)" />
            <text x="46" y="52" textAnchor="middle" className="fill-foreground font-mono text-[18px] font-semibold">
              {shares.completed}%
            </text>
          </svg>
          <div className="grid gap-2">
            <strong className="text-[15px]">{shares.completed}% met</strong>
            {canEdit && (
              <Button variant="outline" size="sm" className="rounded-sm" onClick={() => setEditingDetails(true)}>
                <PencilIcon aria-hidden="true" />
                Edit details
              </Button>
            )}
          </div>
        </div>
      </header>

      <ol aria-label="Where this request stands" className="grid grid-cols-2 gap-4 rounded-md border border-border bg-card p-4 sm:grid-cols-4 sm:p-5">
        {journey.map((step) => (
          <li key={step.label} className="grid content-start gap-1.5">
            <span className="h-1 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
              <span className="block h-full rounded-full bg-chart-2 transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${step.fill}%` }} />
            </span>
            <span className={cn(label, step.fill > 0 && "text-foreground")}>{step.label}</span>
            <span className="text-xs text-muted-foreground">{step.detail}</span>
          </li>
        ))}
      </ol>

      {locked && (
        <p className="flex items-center gap-2 rounded-sm border border-border bg-muted/50 px-3.5 py-2.5 text-sm text-muted-foreground">
          <LockIcon className="size-4 shrink-0" aria-hidden="true" />
          {locked}
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section aria-labelledby="items-heading" className="grid gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="items-heading" className={label}>
              Items · {data.items.length}
            </h2>
            {canEdit && data.items.length < REQUEST_LIMITS.items && (
              <Button variant="outline" size="sm" className="rounded-sm" onClick={() => setItemDialog({ item: null })}>
                <PlusIcon aria-hidden="true" />
                Add item
              </Button>
            )}
          </div>
          {data.items.map((item) => (
            <ul key={item.id} className="rounded-md border border-border bg-card p-4 sm:p-5">
              <ItemRow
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
            </ul>
          ))}
        </section>

        <aside className="grid gap-3">
          <section aria-label="Description" className="grid gap-1.5 rounded-md border border-border bg-card p-4">
            <span className={label}>What is needed</span>
            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">{data.description}</p>
          </section>
          <section aria-label="Place" className="grid gap-1.5 rounded-md border border-border bg-card p-4">
            <span className={label}>Place</span>
            <p className="flex items-start gap-2 text-sm">
              <MapPinIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>
                {data.location.name}
                <span className="block text-xs text-muted-foreground">{data.location.publicAddress}</span>
              </span>
            </p>
          </section>
          <section aria-label="Public view" className="grid gap-1.5 rounded-md border border-border bg-card p-4">
            <span className={label}>Public view</span>
            <Link href={publicHref} className="inline-flex items-center gap-1.5 text-sm text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground">
              See it as donors do <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </section>
        </aside>
      </div>

      {canEdit && (
        <>
          <RequestDetailsDialog open={editingDetails} request={data} onClose={() => setEditingDetails(false)} onSubmit={saveDetails} />
          <ItemDialog open={itemDialog !== null} item={itemDialog?.item ?? null} requester={data.requester} onClose={() => setItemDialog(null)} onAdd={add} onUpdate={update} />
        </>
      )}
    </main>
  );
}
