"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { EventCover } from "@/components/display/event-cover";
import { MalaysiaMap, type MalaysiaMapHandle, type MapPin } from "@/components/display/malaysia-map";
import { BackLink } from "@/components/layout/back-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusLabel } from "@/features/event/components/status-label";
import { EVENT_STATUS } from "@/features/event/constants";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { DonateButton } from "@/features/donation/components/donate-button";
import { TYPE_LABEL } from "@/features/organization/constants";
import { ApiError, type PublicRequest } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { plural } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { BadgeCheckIcon, CrownIcon, MapPinIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { REQUEST_STATUS } from "../../constants";
import { hasNeed } from "../../lib/progress";
import { canRequestAsMember } from "../../lib/permissions";
import { usePublicEvent } from "../../queries";
import { ItemRow } from "../item-row";

const label = "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";
const sectionHeading = "font-heading text-2xl leading-none font-extrabold text-foreground uppercase";

type Place = PublicRequest["location"] & { requests: PublicRequest[]; open: number };

/** /events/[eventId]: the public view of one event. Who leads and takes part, where the needs are, and each request's progress. */
export function PublicEventView() {
  const { eventId } = useParams<{ eventId: string }>();
  const { account } = useAuth();
  const detail = usePublicEvent(eventId);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const mapRef = useRef<MalaysiaMapHandle>(null);

  const requests = useMemo(() => detail.data?.requests ?? [], [detail.data]);
  const places = useMemo(() => {
    const byPlace = new Map<string, Place>();
    for (const request of requests) {
      const place = byPlace.get(request.location.id) ?? { ...request.location, requests: [], open: 0 };
      place.requests.push(request);
      if (request.items.some((item) => item.status === "OPEN" && hasNeed(item.progress))) place.open += 1;
      byPlace.set(place.id, place);
    }
    return [...byPlace.values()];
  }, [requests]);
  const pins: MapPin[] = places.map((place) => ({
    id: place.id,
    latitude: place.latitude,
    longitude: place.longitude,
    label: place.name,
    count: place.requests.length,
    attention: place.open > 0,
    ariaLabel: `${place.name}: ${plural(place.requests.length, "request")}${place.open ? `, ${place.open} still in need` : ""}`,
  }));

  if (detail.isLoading) {
    return (
      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-5 px-5 pt-26 pb-16" aria-busy="true">
        <Skeleton className="h-12 w-96 max-w-full" />
        <Skeleton className="h-80 w-full" />
        <Skeleton className="h-48 w-full" />
      </main>
    );
  }

  if (detail.isError || !detail.data) {
    const missing = detail.error instanceof ApiError && detail.error.status === 404;
    return (
      <main className="mx-auto grid w-full max-w-md flex-1 content-start gap-3 px-5 pt-26 pb-16">
        <BackLink fallback="/events" label="Events" className="-ml-0.5 justify-self-start" />
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">{missing ? "Event not found" : "Couldn't load this event"}</h1>
        {missing ? (
          <p className="text-sm text-muted-foreground">It doesn&apos;t exist, or it is still waiting for its lead organization.</p>
        ) : (
          <Button variant="outline" size="sm" className="justify-self-start rounded-sm" onClick={() => detail.refetch()}>
            Retry
          </Button>
        )}
      </main>
    );
  }

  const { event, organizations } = detail.data;
  const shown = placeId ? requests.filter((r) => r.location.id === placeId) : requests;
  const selected = places.find((p) => p.id === placeId) ?? null;
  const canRequest = event.status === "ACTIVE" && canRequestAsMember(account);

  function pick(id: string | null) {
    setPlaceId(id);
    if (id) mapRef.current?.focusPin(id);
    else mapRef.current?.showAll();
  }

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-6 px-5 pt-26 pb-16">
      <BackLink fallback="/events" label="Events" className="-ml-0.5 justify-self-start" />

      <EventCover url={event.coverUrl} title={event.title} priority className="max-h-80 rounded-sm border border-border" />

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <StatusLabel status={EVENT_STATUS[event.status]} />
            <span className="font-mono text-xs text-muted-foreground tabular-nums">Since {dateFormat.format(new Date(event.createdAt))}</span>
          </div>
          <h1 className="mt-2 font-heading text-[clamp(2.2rem,5vw,3.4rem)] leading-[0.95] font-extrabold text-balance text-foreground uppercase">{event.title}</h1>
          {event.description && <p className="mt-3 max-w-prose text-sm text-muted-foreground">{event.description}</p>}
          <p className="mt-2 font-mono text-[11px] text-muted-foreground">Simulation · synthetic needs at real public places · published needs are not independently verified</p>
        </div>
        {canRequest ? (
          <Link href={`/events/${event.id}/requests/new`} className={cn(buttonVariants(), "h-10 rounded-sm px-4")}>
            <PlusIcon aria-hidden="true" />
            Request help
          </Link>
        ) : (
          event.status === "ACTIVE" &&
          !account && (
            <Link href={`/login?next=${encodeURIComponent(`/events/${event.id}`)}`} className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-sm px-4")}>
              Sign in to request help
            </Link>
          )
        )}
      </header>

      <section aria-labelledby="organizations-heading" className="grid gap-3">
        <h2 id="organizations-heading" className={sectionHeading}>
          Organizations
        </h2>
        <ul className="flex flex-wrap gap-2">
          {organizations.map((org) => (
            <li key={org.id} className="inline-flex items-center gap-2 rounded-sm border border-border bg-card px-3 py-2 text-sm">
              <EntityAvatar url={org.logoUrl} id={org.id} name={org.name} size={22} kind="organization" />
              {org.role === "LEAD" ? <CrownIcon className="size-3.5 text-primary" aria-label="Lead" /> : <BadgeCheckIcon className="size-3.5 text-chart-2" aria-hidden="true" />}
              <span className="font-medium text-foreground">{org.name}</span>
              <span className="font-mono text-xs text-muted-foreground">{TYPE_LABEL[org.type]}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Where help is needed" className="grid overflow-hidden rounded-sm border border-border bg-card lg:grid-cols-[minmax(0,1.85fr)_minmax(16rem,1fr)]">
        <div className="flex min-w-0 flex-col border-b border-border lg:border-r lg:border-b-0">
          <div className="flex min-h-12.75 items-center border-b border-border px-3">
            <span className={label}>Where help is needed</span>
          </div>
          <MalaysiaMap
            className="h-80 sm:h-95"
            handleRef={mapRef}
            pins={pins}
            selectedId={placeId}
            onSelect={setPlaceId}
            renderTooltip={(pin) => {
              const place = places.find((p) => p.id === pin.id);
              return place && (
                <span className="grid gap-0.5 text-left">
                  <span className="font-medium">{place.name}</span>
                  <span className="text-xs text-muted-foreground">{plural(place.requests.length, "request")}</span>
                </span>
              );
            }}
          />
        </div>
        <div className="flex min-w-0 flex-col max-lg:max-h-80 lg:h-[calc(23.75rem+3.1875rem)]">
          <div className="flex min-h-12.75 items-center justify-between gap-2 border-b border-border px-3">
            <span className={label}>{plural(places.length, "place")}</span>
            {selected && (
              <Button variant="ghost" size="sm" className="rounded-sm" onClick={() => pick(null)}>
                Show all
              </Button>
            )}
          </div>
          {places.length === 0 ? (
            <p className="px-3 py-6 text-sm text-muted-foreground">No requests yet.</p>
          ) : (
            <ul className="overflow-y-auto">
              {places.map((place) => (
                <li key={place.id}>
                  <button
                    type="button"
                    onClick={() => pick(place.id === placeId ? null : place.id)}
                    aria-pressed={place.id === placeId}
                    className={cn(
                      "grid w-full gap-0.5 border-b border-border px-3 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                      place.id === placeId && "bg-muted",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                      <MapPinIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="truncate">{place.name}</span>
                    </span>
                    <span className="truncate pl-5 text-xs text-muted-foreground">{place.publicAddress}</span>
                    <span className="pl-5 font-mono text-xs text-muted-foreground">
                      {plural(place.requests.length, "request")}
                      {place.open > 0 && ` · ${place.open} in need`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="requests-heading" className="grid gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="requests-heading" className={sectionHeading}>
            Requests
          </h2>
          <span className="font-mono text-xs text-muted-foreground" aria-live="polite">
            {selected ? `${plural(shown.length, "request")} at ${selected.name}` : plural(shown.length, "request")}
          </span>
        </div>
        {shown.length === 0 ? (
          <p className="rounded-sm border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">No requests yet.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {shown.map((request) => (
              <li key={request.id} className="grid content-start gap-3 rounded-sm border border-border bg-card p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                    {request.requester.organization && (
                      <EntityAvatar url={request.requester.organization.logoUrl} id={request.requester.organization.id} name={request.requester.organization.name} size={20} kind="organization" />
                    )}
                    <span className="truncate">{request.requester.type === "ORGANIZATION" ? request.requester.organization?.name : "Member request"}</span>
                  </span>
                  <StatusLabel status={REQUEST_STATUS[request.status]} />
                </div>
                <div>
                  <h3 className="font-heading text-xl leading-tight font-extrabold text-foreground uppercase">{request.title}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPinIcon className="size-3.5 shrink-0" aria-hidden="true" />
                    {request.location.name}
                  </p>
                  <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{request.description}</p>
                </div>
                <ul className="divide-y divide-border border-t border-border pt-3">
                  {request.items.map((item) => (
                    <ItemRow key={item.id} item={item} action={<DonateButton request={request} item={item} eventStatus={event.status} />} />
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
