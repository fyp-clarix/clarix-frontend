"use client";

import { CategoryFilterPill, lookFor } from "@/components/display/category-chip";
import { EventCover } from "@/components/display/event-cover";
import { MalaysiaMap, type MalaysiaMapHandle, type MapPin } from "@/components/display/malaysia-map";
import { OrgTileGrid } from "@/components/display/org-tile-grid";
import { BackLink } from "@/components/layout/back-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusLabel } from "@/features/event/components/status-label";
import { EVENT_STATUS } from "@/features/event/constants";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { TYPE_LABEL } from "@/features/organization/constants";
import { ApiError, type PublicRequest } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { plural } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { ChartPieIcon, PlusIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { hasNeed, requestShares } from "../../lib/progress";
import { canRequestAsMember } from "../../lib/permissions";
import { usePublicEvent } from "../../queries";
import { RequestCard } from "./request-card";
import { RequestModal } from "./request-modal";
import { AllocateItemButton } from "@/features/mission/components/allocation/allocate-item-button";

const sectionHeading = "font-heading text-2xl leading-none font-extrabold text-foreground uppercase";
const chip = "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const chipOn = "border-foreground bg-foreground text-background";
const chipOff = "border-border bg-card text-foreground hover:border-foreground/40";

type Place = PublicRequest["location"] & { requests: PublicRequest[]; open: number };
type StatusFilter = "ALL" | "OPEN" | "TARGET_MET";
type Sort = "NEEDED" | "NEWEST" | "NEARLY";

const SORTS: { value: Sort; label: string }[] = [
  { value: "NEEDED", label: "Most needed" },
  { value: "NEWEST", label: "Newest" },
  { value: "NEARLY", label: "Nearly done" },
];

/** /events/[eventId]: the public view of one event. The cover and header, where the needs are, every request, and who runs it. */
export function PublicEventView() {
  const { eventId } = useParams<{ eventId: string }>();
  const { account } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const detail = usePublicEvent(eventId);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [fundsOnly, setFundsOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("NEEDED");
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
  const categories = useMemo(() => [...new Set(requests.flatMap((r) => r.items.map((item) => item.category.code)))], [requests]);

  const shown = useMemo(() => {
    const list = requests.filter(
      (r) =>
        (!placeId || r.location.id === placeId) &&
        (status === "ALL" || r.status === status) &&
        (!category || r.items.some((item) => item.category.code === category)) &&
        (!fundsOnly || r.items.some((item) => item.type === "FUNDS" && item.status === "OPEN")),
    );
    const done = (r: PublicRequest) => requestShares(r.items).completed;
    if (sort === "NEWEST") list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (sort === "NEEDED") list.sort((a, b) => done(a) - done(b));
    if (sort === "NEARLY") list.sort((a, b) => (b.status === "OPEN" ? done(b) : -1) - (a.status === "OPEN" ? done(a) : -1));
    return list;
  }, [requests, placeId, status, category, fundsOnly, sort]);

  const openId = search.get("request");
  const opened = requests.find((r) => r.id === openId) ?? null;
  function openRequest(id: string | null) {
    const params = new URLSearchParams(search.toString());
    if (id) params.set("request", id);
    else params.delete("request");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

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
        <Skeleton className="h-80 w-full" />
        <Skeleton className="h-12 w-96 max-w-full" />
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
  const selected = places.find((p) => p.id === placeId) ?? null;
  const canRequest = event.status === "ACTIVE" && canRequestAsMember(account);
  // The event lead's lead coordinators allocate from here too (convenience only; the backend decides).
  const leadId = organizations.find((o) => o.role === "LEAD")?.id;
  const allocatorOrg =
    event.status === "ACTIVE" && account?.membership?.role === "LEAD_COORDINATOR" && account.membership.organizationId === leadId ? leadId : null;
  const filtered = !!placeId || !!category || status !== "ALL" || fundsOnly;

  function pick(id: string | null) {
    setPlaceId(id);
    if (id) mapRef.current?.focusPin(id);
    else mapRef.current?.showAll();
  }

  function clearFilters() {
    pick(null);
    setCategory(null);
    setStatus("ALL");
    setFundsOnly(false);
  }

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-8 px-5 pt-26 pb-16">
      <BackLink fallback="/events" label="Events" className="-ml-0.5 justify-self-start" />

      <div className="grid gap-5">
        <EventCover url={event.coverUrl} title={event.title} priority className="aspect-[21/9] w-full rounded-sm border border-border sm:aspect-[21/7]" />
        <header className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <h1 className="min-w-0 font-heading text-[clamp(2.2rem,5vw,3.4rem)] leading-[0.95] font-extrabold text-balance text-foreground uppercase">{event.title}</h1>
            <div className="flex flex-wrap items-center gap-2">
              {event.status !== "AWAITING_LEAD" && (
                <Link href={`/events/${event.id}/report`} className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-sm px-4")}>
                  <ChartPieIcon aria-hidden="true" />
                  Transparency report
                </Link>
              )}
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
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <StatusLabel status={EVENT_STATUS[event.status]} />
            <span className="font-mono text-xs text-muted-foreground tabular-nums">Since {dateFormat.format(new Date(event.createdAt))}</span>
          </div>
          {event.description && <p className="max-w-prose text-sm text-muted-foreground">{event.description}</p>}
        </header>
      </div>

      <section aria-labelledby="map-heading" className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="map-heading" className={sectionHeading}>
            Where help is needed
          </h2>
          <span className="font-mono text-xs text-muted-foreground">
            {plural(places.length, "place")} · tap a pin to see its requests
          </span>
        </div>
        <div className="overflow-hidden rounded-sm border border-border bg-card">
          <MalaysiaMap
            className="h-80 sm:h-105"
            handleRef={mapRef}
            pins={pins}
            selectedId={placeId}
            onSelect={setPlaceId}
            renderTooltip={(pin) => {
              const place = places.find((p) => p.id === pin.id);
              return (
                place && (
                  <span className="grid gap-0.5 text-left">
                    <span className="font-medium">{place.name}</span>
                    <span className="text-xs text-muted-foreground">{plural(place.requests.length, "request")}</span>
                  </span>
                )
              );
            }}
          />
        </div>
      </section>

      <section aria-labelledby="requests-heading" className="grid gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="requests-heading" className={sectionHeading}>
            Requests
          </h2>
          <span className="font-mono text-xs text-muted-foreground" aria-live="polite">
            {plural(shown.length, "request")}
            {selected && ` at ${selected.name}`}
          </span>
        </div>

        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by status">
            {(
              [
                ["ALL", "All"],
                ["OPEN", "Open"],
                ["TARGET_MET", "Target met"],
              ] as const
            ).map(([value, text]) => (
              <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)} className={cn(chip, status === value ? chipOn : chipOff)}>
                {text}
              </button>
            ))}
            <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
            <button type="button" aria-pressed={fundsOnly} onClick={() => setFundsOnly(!fundsOnly)} className={cn(chip, fundsOnly ? chipOn : chipOff)}>
              Takes donations
            </button>
            <label className="ml-auto flex items-center gap-2 text-[13px] text-muted-foreground">
              Sort
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="h-8 rounded-sm border border-input bg-card px-2 text-[13px] text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by what is needed">
            {categories.map((code) => (
              <CategoryFilterPill key={code} code={code} label={lookFor(code).label} on={category === code} onClick={() => setCategory(category === code ? null : code)} />
            ))}
            {selected && (
              <button type="button" onClick={() => pick(null)} className={cn(chip, chipOn)}>
                {selected.name}
                <XIcon className="size-3.5" aria-label="Clear place" />
              </button>
            )}
            {filtered && (
              <button type="button" onClick={clearFilters} className="text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground">
                Clear filters
              </button>
            )}
          </div>
        </div>

        {shown.length === 0 ? (
          <p className="rounded-sm border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            {requests.length === 0 ? "No requests yet." : "No request matches these filters."}
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((request) => (
              <RequestCard key={request.id} request={request} onOpen={() => openRequest(request.id)} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="organizations-heading" className="grid gap-3">
        <h2 id="organizations-heading" className={sectionHeading}>
          Organized by
        </h2>
        <OrgTileGrid orgs={organizations.map((org) => ({ id: org.id, name: org.name, logoUrl: org.logoUrl, lead: org.role === "LEAD", caption: org.role === "LEAD" ? "Lead" : TYPE_LABEL[org.type] }))} />
      </section>

      <RequestModal
        request={opened}
        eventStatus={event.status}
        onClose={() => openRequest(null)}
        itemAction={
          allocatorOrg && opened
            ? (item) => <AllocateItemButton orgId={allocatorOrg} eventId={event.id} item={item} requestTitle={opened.title} place={opened.location.name} />
            : undefined
        }
      />
    </main>
  );
}
