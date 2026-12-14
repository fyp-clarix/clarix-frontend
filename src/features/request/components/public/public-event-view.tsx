"use client";

import { usePageContext } from "@/hooks/use-page-context";
import { SortSelect } from "@/components/forms/sort-select";
import { CategoryChip, lookFor } from "@/components/display/category-chip";
import { EventCover } from "@/components/display/event-cover";
import {
  MalaysiaMap,
  type MalaysiaMapHandle,
  type MapPin,
} from "@/components/display/malaysia-map";
import { OrgTileGrid } from "@/components/display/org-tile-grid";
import { BackLink } from "@/components/layout/back-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { REQUEST_STATUS } from "../../constants";
import { groupByCategory } from "../../lib/group";
import { hasNeed, requestShares } from "../../lib/progress";
import { canRequestAsMember } from "../../lib/permissions";
import { useMyRequests, usePublicEvent } from "../../queries";
import { RequestCard, YourRequest } from "./request-card";
import { RequestModal } from "./request-modal";
import { AllocateItemButton } from "@/features/mission/components/allocation/allocate-item-button";
import { roleAllows } from "@/lib/roles";

const sectionHeading =
  "font-heading text-2xl leading-none font-extrabold text-foreground uppercase";

type Place = PublicRequest["location"] & {
  requests: PublicRequest[];
  open: number;
};
type Sort =
  "NEEDED" | "NEARLY" | "UNDERWAY" | "NEWEST" | "OLDEST" | "ITEMS" | "NAME";

const SORTS: { value: Sort; label: string }[] = [
  { value: "NEEDED", label: "Most needed" },
  { value: "NEARLY", label: "Nearly done" },
  { value: "UNDERWAY", label: "Most on the way" },
  { value: "NEWEST", label: "Newest" },
  { value: "OLDEST", label: "Oldest" },
  { value: "ITEMS", label: "Most items" },
  { value: "NAME", label: "Title A–Z" },
];
const tabLabel = (code: string) =>
  code === "MONETARY" ? "Money" : lookFor(code).label;

/** /events/[eventId]: the public view of one event. The cover and header, where the needs are, every request, and who runs it. */
export function PublicEventView() {
  const { eventId } = useParams<{ eventId: string }>();
  const { account } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const detail = usePublicEvent(eventId);
  const mine = useMyRequests({ eventId, pageSize: 100 }, !!account);
  const mineIds = useMemo(
    () => new Set((mine.data?.items ?? []).map((r) => r.id)),
    [mine.data],
  );
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [tab, setTab] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("NEEDED");
  const mapRef = useRef<MalaysiaMapHandle>(null);

  const requests = useMemo(() => detail.data?.requests ?? [], [detail.data]);
  const places = useMemo(() => {
    const byPlace = new Map<string, Place>();
    for (const request of requests) {
      const place = byPlace.get(request.location.id) ?? {
        ...request.location,
        requests: [],
        open: 0,
      };
      place.requests.push(request);
      if (
        request.items.some(
          (item) => item.status === "OPEN" && hasNeed(item.progress),
        )
      )
        place.open += 1;
      byPlace.set(place.id, place);
    }
    return [...byPlace.values()];
  }, [requests]);
  // One tab per kind of need, money first; the tabs stay put while filters change what each holds.
  const tabs = useMemo(
    () => groupByCategory(requests).map((group) => group.code),
    [requests],
  );
  const activeTab = tab && tabs.includes(tab) ? tab : (tabs[0] ?? null);

  const shown = useMemo(() => {
    const list = [...requests];
    const done = (r: PublicRequest) => requestShares(r.items).completed;
    const underway = (r: PublicRequest) => requestShares(r.items).committed;
    if (sort === "NEEDED") list.sort((a, b) => done(a) - done(b));
    if (sort === "NEARLY")
      list.sort(
        (a, b) =>
          (b.status === "OPEN" ? done(b) : -1) -
          (a.status === "OPEN" ? done(a) : -1),
      );
    if (sort === "UNDERWAY") list.sort((a, b) => underway(b) - underway(a));
    if (sort === "NEWEST")
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (sort === "OLDEST")
      list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (sort === "ITEMS") list.sort((a, b) => b.items.length - a.items.length);
    if (sort === "NAME") list.sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [requests, sort]);
  const groups = useMemo(() => groupByCategory(shown), [shown]);

  const openId = search.get("request");
  const opened = requests.find((r) => r.id === openId) ?? null;
  function openRequest(id: string | null) {
    const params = new URLSearchParams(search.toString());
    if (id) params.set("request", id);
    else params.delete("request");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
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

  const shownRequest = requests.find((r) => r.id === search.get("request"));
  usePageContext(
    detail.data
      ? {
          view: "Public event page",
          entities: [
            {
              kind: "event",
              id: detail.data.event.id,
              label: detail.data.event.title,
            },
            ...(shownRequest
              ? [
                  {
                    kind: "request" as const,
                    id: shownRequest.id,
                    label: shownRequest.title,
                  },
                ]
              : []),
          ],
        }
      : null,
  );

  if (detail.isLoading) {
    return (
      <main
        className="mx-auto grid w-full max-w-6xl flex-1 gap-5 px-5 pt-26 pb-16"
        aria-busy="true"
      >
        <Skeleton className="h-80 w-full" />
        <Skeleton className="h-12 w-96 max-w-full" />
        <Skeleton className="h-48 w-full" />
      </main>
    );
  }

  if (detail.isError || !detail.data) {
    const missing =
      detail.error instanceof ApiError && detail.error.status === 404;
    return (
      <main className="mx-auto grid w-full max-w-md flex-1 content-start gap-3 px-5 pt-26 pb-16">
        <BackLink
          fallback="/events"
          label="Events"
          className="-ml-0.5 justify-self-start"
        />
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">
          {missing ? "Event not found" : "Couldn't load this event"}
        </h1>
        {missing ? (
          <p className="text-sm text-muted-foreground">
            It doesn&apos;t exist, or it is still waiting for its lead
            organization.
          </p>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="justify-self-start rounded-sm"
            onClick={() => detail.refetch()}
          >
            Retry
          </Button>
        )}
      </main>
    );
  }

  const { event, organizations } = detail.data;
  // Requests the viewer manages open their editor instead of the window: their own member requests, and their
  // organization's (any member may read those; requester roles edit).
  const isOwn = (r: PublicRequest) =>
    mineIds.has(r.id) ||
    (r.requester.type === "ORGANIZATION" &&
      !!account?.membership &&
      r.requester.organization?.id === account.membership.organizationId);
  function open(r: PublicRequest) {
    if (isOwn(r)) router.push(`/requests/${r.id}`);
    else openRequest(r.id);
  }
  const selected = places.find((p) => p.id === placeId) ?? null;
  const canRequest = event.status === "ACTIVE" && canRequestAsMember(account);
  // The event lead's org admins, lead coordinators and coordinators (2026-12-14) allocate from here too (convenience
  // only; the backend decides).
  const leadId = organizations.find((o) => o.role === "LEAD")?.id;
  const allocatorOrg =
    event.status === "ACTIVE" &&
    roleAllows(account?.membership?.role, [
      "LEAD_COORDINATOR",
      "COORDINATOR",
    ]) &&
    account?.membership?.organizationId === leadId
      ? leadId
      : null;

  function pick(id: string | null) {
    setPlaceId(id);
    if (id) mapRef.current?.focusPin(id);
    else mapRef.current?.showAll();
  }

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-8 px-5 pt-26 pb-16">
      <BackLink
        fallback="/events"
        label="Events"
        className="-ml-0.5 justify-self-start"
      />

      {/* The cover beside what the event is, where it stands, and what to do next: the same header as the workspace's. */}
      <header className="grid gap-5 rounded-sm border border-border bg-card p-3 sm:p-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6">
        <EventCover
          url={event.coverUrl}
          title={event.title}
          priority
          className="aspect-video w-full rounded-sm lg:aspect-auto lg:h-full lg:min-h-60"
        />
        <div className="flex min-w-0 flex-col gap-4 lg:py-1">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <StatusLabel status={EVENT_STATUS[event.status]} />
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              Since {dateFormat.format(new Date(event.createdAt))}
            </span>
          </div>
          <h1 className="font-heading text-[clamp(2rem,4vw,3rem)] leading-[0.95] font-extrabold text-balance text-foreground uppercase">
            {event.title}
          </h1>
          {event.description && (
            <p className="line-clamp-5 max-w-prose text-sm text-muted-foreground">
              {event.description}
            </p>
          )}
          <div className="mt-auto flex flex-wrap items-center gap-2">
            {event.status !== "AWAITING_LEAD" && (
              <Link
                href={`/events/${event.id}/report`}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "h-10 rounded-sm px-4",
                )}
              >
                <ChartPieIcon aria-hidden="true" />
                Transparency report
              </Link>
            )}
            {canRequest ? (
              <Link
                href={`/events/${event.id}/requests/new`}
                className={cn(buttonVariants(), "h-10 rounded-sm px-4")}
              >
                <PlusIcon aria-hidden="true" />
                Request help
              </Link>
            ) : (
              event.status === "ACTIVE" &&
              !account && (
                <Link
                  href={`/login?next=${encodeURIComponent(`/events/${event.id}`)}`}
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "h-10 rounded-sm px-4",
                  )}
                >
                  Sign in to request help
                </Link>
              )
            )}
          </div>
        </div>
      </header>

      <section aria-labelledby="map-heading" className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="map-heading" className={sectionHeading}>
            Where help is needed
          </h2>
          <span className="font-mono text-xs text-muted-foreground">
            {plural(places.length, "place")} · tap a pin to see its requests
          </span>
        </div>
        <div className="relative overflow-hidden rounded-sm border border-border bg-card">
          <MalaysiaMap
            className="h-80 sm:h-105"
            handleRef={mapRef}
            pins={pins}
            selectedId={placeId}
            onSelect={pick}
            renderTooltip={(pin) => {
              const place = places.find((p) => p.id === pin.id);
              return (
                place && (
                  <span className="grid gap-0.5 text-left">
                    <span className="font-medium">{place.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {plural(place.requests.length, "request")}
                    </span>
                  </span>
                )
              );
            }}
          />
          {selected && (
            <div
              role="dialog"
              aria-label={selected.name}
              className="absolute bottom-3 left-3 z-30 grid max-h-[calc(100%-1.5rem)] w-[min(20rem,calc(100%-1.5rem))] content-start gap-2.5 overflow-y-auto rounded-sm border border-border bg-background p-3.5 shadow-lg"
            >
              <button
                type="button"
                aria-label="Close and show the whole map"
                onClick={() => pick(null)}
                className="absolute top-2 right-2 grid size-7 place-items-center rounded-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <XIcon className="size-4" aria-hidden="true" />
              </button>
              <div className="grid gap-0.5 pr-7">
                <p className="min-w-0 text-sm leading-snug font-semibold wrap-break-word">
                  {selected.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {[selected.area, plural(selected.requests.length, "request")]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <ul className="grid">
                {selected.requests.map((request) => {
                  const codes = [
                    ...new Set(request.items.map((item) => item.category.code)),
                  ];
                  return (
                    <li
                      key={request.id}
                      className="border-t border-border first:border-t-0"
                    >
                      <button
                        type="button"
                        onClick={() => open(request)}
                        className="grid w-full gap-1.5 rounded-sm px-1 py-2.5 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <span className="line-clamp-2 text-[13px] leading-snug font-medium">
                          {request.title}
                        </span>
                        {isOwn(request) && <YourRequest />}
                        <span className="flex flex-wrap items-center gap-1.5">
                          {codes.slice(0, 5).map((code) => (
                            <CategoryChip key={code} code={code} size="sm" />
                          ))}
                          <StatusLabel
                            status={REQUEST_STATUS[request.status]}
                            className="ml-auto text-xs text-muted-foreground"
                          />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="requests-heading" className="grid gap-4">
        <div className="flex items-baseline gap-3">
          <h2 id="requests-heading" className={sectionHeading}>
            Requests
          </h2>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {requests.length}
          </span>
        </div>

        {requests.length === 0 || !activeTab ? (
          <p className="rounded-sm border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            No requests yet.
          </p>
        ) : (
          <Tabs
            value={activeTab}
            onValueChange={(value) => setTab(value as string)}
            className="grid gap-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="-mx-1 max-w-full min-w-0 overflow-x-auto px-1">
                <TabsList>
                  {tabs.map((code) => {
                    const Icon = lookFor(code).icon;
                    const count =
                      groups.find((g) => g.code === code)?.requests.length ?? 0;
                    return (
                      <TabsTrigger
                        key={code}
                        value={code}
                        className="flex-none px-2.5"
                      >
                        <Icon aria-hidden="true" />
                        {tabLabel(code)}
                        <span className="font-mono text-xs text-muted-foreground tabular-nums">
                          {count}
                        </span>
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              </div>
              <SortSelect
                options={SORTS}
                value={sort}
                onChange={setSort}
                label="Sort requests"
              />
            </div>
            {tabs.map((code) => {
              const list = groups.find((g) => g.code === code)?.requests ?? [];
              return (
                <TabsContent key={code} value={code}>
                  {list.length === 0 ? (
                    <p className="rounded-sm border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
                      No {tabLabel(code).toLowerCase()} requests.
                    </p>
                  ) : (
                    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {list.map((request) => (
                        <RequestCard
                          key={request.id}
                          request={request}
                          own={isOwn(request)}
                          onOpen={() => open(request)}
                        />
                      ))}
                    </ul>
                  )}
                </TabsContent>
              );
            })}
          </Tabs>
        )}
      </section>

      <section aria-labelledby="organizations-heading" className="grid gap-3">
        <h2 id="organizations-heading" className={sectionHeading}>
          Organized by
        </h2>
        <OrgTileGrid
          orgs={organizations.map((org) => ({
            id: org.id,
            name: org.name,
            logoUrl: org.logoUrl,
            lead: org.role === "LEAD",
            caption: org.role === "LEAD" ? "Lead" : TYPE_LABEL[org.type],
          }))}
        />
      </section>

      <RequestModal
        request={opened}
        eventStatus={event.status}
        onClose={() => openRequest(null)}
        itemAction={
          allocatorOrg && opened
            ? (item) => (
                <AllocateItemButton
                  orgId={allocatorOrg}
                  eventId={event.id}
                  item={item}
                  requestTitle={opened.title}
                  place={opened.location.name}
                />
              )
            : undefined
        }
      />
    </main>
  );
}
