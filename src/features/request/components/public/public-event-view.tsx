"use client";

import { usePageContext } from "@/hooks/use-page-context";
import { SortSelect } from "@/components/forms/sort-select";
import { CategoryChip } from "@/components/display/category-chip";
import { EventCover } from "@/components/display/event-cover";
import {
  MalaysiaMap,
  type MalaysiaMapHandle,
  type MapPin,
} from "@/components/display/malaysia-map";
import { OrgStack } from "@/components/display/org-stack";
import { BackLink } from "@/components/layout/back-link";
import { Pager } from "@/components/table/pager";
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
import { ChartPieIcon, PlusIcon, SearchIcon, XIcon } from "lucide-react";
import Link from "next/link";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { REQUEST_STATUS } from "../../constants";
import { hasNeed, requestShares } from "../../lib/progress";
import { canRequestAsMember } from "../../lib/permissions";
import { useMyRequests, usePublicEvent } from "../../queries";
import { EventLedger } from "./event-ledger";
import { YourRequest } from "./request-card";
import { RequestRow } from "./request-row";
import { RequestModal } from "./request-modal";
import { AllocateItemButton } from "@/features/mission/components/allocation/allocate-item-button";
import { roleAllows } from "@/lib/roles";

const sectionHeading =
  "font-heading text-2xl leading-none font-extrabold text-foreground uppercase";
const railHeading =
  "font-heading text-xl leading-none font-extrabold text-foreground uppercase";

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
const PAGE_SIZE = 6;

type Need = "ALL" | "NEEDED" | "MET";
const NEEDS: { value: Need; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "NEEDED", label: "Still needed" },
  { value: "MET", label: "Target met" },
];
// Still needed: some open item has room left for more help.
const stillNeeded = (r: PublicRequest) =>
  r.items.some((item) => item.status === "OPEN" && hasNeed(item.progress));

/**
 * /events/[eventId]: the public view of one event. The cover and header; a rail on the left with the event map and the
 * event's live ledger; and the page itself: every request as a list, filtered by status. Who takes part is a row of pictures in the header.
 */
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
  const [need, setNeed] = useState<Need>("ALL");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<Sort>("NEEDED");
  const [text, setText] = useState("");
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
      if (stillNeeded(request)) place.open += 1;
      byPlace.set(place.id, place);
    }
    return [...byPlace.values()];
  }, [requests]);
  const shown = useMemo(() => {
    const q = text.trim().toLowerCase();
    const list = q
      ? requests.filter((r) =>
          [r.title, r.location.name, r.location.area ?? ""].some((s) =>
            s.toLowerCase().includes(q),
          ),
        )
      : [...requests];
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
  }, [requests, sort, text]);
  const needed = useMemo(() => shown.filter(stillNeeded), [shown]);
  const list =
    need === "NEEDED"
      ? needed
      : need === "MET"
        ? shown.filter((r) => !stillNeeded(r))
        : shown;
  // A filter that leaves fewer pages falls back to the last one there is.
  const current = Math.min(
    page,
    Math.max(1, Math.ceil(list.length / PAGE_SIZE)),
  );
  const paged = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const countOf = (n: Need) =>
    n === "ALL"
      ? shown.length
      : n === "NEEDED"
        ? needed.length
        : shown.length - needed.length;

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
    <main className="mx-auto grid w-full max-w-7xl flex-1 content-start gap-8 px-5 pt-26 pb-16">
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
          <OrgStack
            orgs={organizations.map((org) => ({
              id: org.id,
              name: org.name,
              logoUrl: org.logoUrl,
              lead: org.role === "LEAD",
              caption: org.role === "LEAD" ? "Lead" : TYPE_LABEL[org.type],
            }))}
          />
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

      {/* The map and the live ledger sit in a rail on the left; the requests are the page. */}
      <div className="grid gap-8 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start xl:grid-cols-[24rem_minmax(0,1fr)]">
        <aside className="grid content-start gap-6 max-lg:order-last">
          <section aria-labelledby="map-heading" className="grid gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="map-heading" className={railHeading}>
                Event map
              </h2>
              <span className="font-mono text-xs text-muted-foreground">
                {plural(places.length, "place")}
              </span>
            </div>
            <div className="relative overflow-hidden rounded-sm border border-border bg-card">
              <MalaysiaMap
                className="h-80"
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
                      {[
                        selected.area,
                        plural(selected.requests.length, "request"),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <ul className="grid">
                    {selected.requests.map((request) => {
                      const codes = [
                        ...new Set(
                          request.items.map((item) => item.category.code),
                        ),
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
                                <CategoryChip
                                  key={code}
                                  code={code}
                                  size="sm"
                                />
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
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-full border-2 border-destructive"
                  aria-hidden="true"
                />
                Still needs help
              </span>
              <span>Pick a pin to see its requests</span>
            </p>
          </section>

          <EventLedger eventId={event.id} onOpenRequest={openRequest} />
        </aside>
        <div className="grid min-w-0 content-start gap-10">
          <section
            aria-labelledby="requests-heading"
            className="grid min-w-0 gap-4"
          >
            <div className="flex items-baseline gap-3">
              <h2
                id="requests-heading"
                className={cn(sectionHeading, "scroll-mt-24")}
              >
                Requests
              </h2>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {requests.length}
              </span>
            </div>

            {requests.length === 0 ? (
              <p className="rounded-sm border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
                No requests yet.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    role="group"
                    aria-label="Filter requests by status"
                    className="flex flex-wrap gap-1.5"
                  >
                    {NEEDS.map((n) => (
                      <button
                        key={n.value}
                        type="button"
                        aria-pressed={need === n.value}
                        onClick={() => {
                          setNeed(n.value);
                          setPage(1);
                        }}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                          need === n.value
                            ? "border-foreground bg-foreground text-background"
                            : "border-border text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {n.label}
                        <span className="font-mono text-[11px] tabular-nums opacity-70">
                          {countOf(n.value)}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">
                    <label className="flex min-w-40 flex-1 items-center gap-2 rounded-sm border border-input bg-card px-2.5 py-1.5 text-muted-foreground focus-within:outline-2 focus-within:outline-ring sm:max-w-64">
                      <SearchIcon
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={text}
                        onChange={(e) => {
                          setText(e.target.value);
                          setPage(1);
                        }}
                        placeholder="Search requests or places"
                        aria-label="Search requests"
                        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                      />
                    </label>
                    <SortSelect
                      options={SORTS}
                      value={sort}
                      onChange={(value) => {
                        setSort(value);
                        setPage(1);
                      }}
                      label="Sort requests"
                    />
                  </div>
                </div>
                {list.length === 0 ? (
                  <p className="rounded-sm border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
                    {text.trim()
                      ? "No requests match your search."
                      : need === "MET"
                        ? "No request has met its target yet."
                        : "Nothing still needs help."}
                  </p>
                ) : (
                  <div className="grid gap-4">
                    <ul className="grid gap-3">
                      {paged.map((request) => (
                        <RequestRow
                          key={request.id}
                          request={request}
                          own={isOwn(request)}
                          onOpen={() => open(request)}
                        />
                      ))}
                    </ul>
                    <Pager
                      page={current}
                      pageSize={PAGE_SIZE}
                      total={list.length}
                      onPage={(next) => {
                        setPage(next);
                        document
                          .getElementById("requests-heading")
                          ?.scrollIntoView({ block: "start" });
                      }}
                    />
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>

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
