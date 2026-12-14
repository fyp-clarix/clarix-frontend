"use client";

import {
  groupByPlace,
  MalaysiaMap,
  splitColor,
  type MalaysiaMapHandle,
  type MapPin,
  type MapRoute,
  type MapSite,
} from "@/components/display/malaysia-map";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { EventDetail, Mission } from "@/lib/api";
import { plural } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { WarehouseIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { orgColors, takingPart } from "../../lib/org-colors";
import { useEventMissions } from "../../queries/allocation";
import { FilterChips } from "../filter-chips";

const STATUS = {
  CREATED: "Waiting for volunteers",
  IN_PROGRESS: "On the way",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
} as const;
const VIEWS = [
  { value: "open", label: "Ongoing" },
  { value: "COMPLETED", label: "Completed" },
] as const;
type View = (typeof VIEWS)[number]["value"];

type EventMissionsMapProps = {
  orgId: string;
  eventId: string;
  event: EventDetail;
  /** The lead sees every organization's missions; others see their own. */
  isLead: boolean;
};

/**
 * The event's missions on a map: a pin at each request place and a route from the site its stock left from, coloured
 * by the organization carrying it, with a dot running along routes on their way. The sidebar lists the same missions;
 * choosing an organization narrows both. Display only: nothing here tracks where a volunteer really is.
 */
export function EventMissionsMap({
  orgId,
  eventId,
  event,
  isLead,
}: EventMissionsMapProps) {
  // The organizations taking part, lead first: their order fixes each one's colour.
  const organizations = useMemo(() => takingPart(event), [event]);
  const [view, setView] = useState<View>("open");
  const missions = useEventMissions(orgId, eventId, {
    status: view === "open" ? undefined : view,
    pageSize: 100,
  });
  const [orgFilter, setOrgFilter] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const mapRef = useRef<MalaysiaMapHandle>(null);

  // One colour per organization, the same as in Allocation.
  const colorOf = useMemo(() => orgColors(organizations), [organizations]);

  const all = useMemo(() => missions.data?.items ?? [], [missions.data]);
  const shown = useMemo(
    () => (orgFilter ? all.filter((m) => m.contributor.id === orgFilter) : all),
    [all, orgFilter],
  );
  const counts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of all)
      counts.set(m.contributor.id, (counts.get(m.contributor.id) ?? 0) + 1);
    return counts;
  }, [all]);
  const legend = organizations.filter(
    (org) => counts.has(org.id) || (!isLead && org.id === orgId),
  );

  const groups = useMemo(
    () => groupByPlace(shown, (m) => m.request.location),
    [shown],
  );
  const { pins, routes, sites } = useMemo(() => {
    const pins: MapPin[] = groups.map((group) => {
      const waiting = group.items.filter((m) => m.status === "CREATED").length;
      return {
        id: group.id,
        latitude: group.place.latitude,
        longitude: group.place.longitude,
        label: group.place.name,
        count: group.items.length,
        attention: waiting > 0,
        // Several organizations heading to one place split the pin into their colours.
        color: splitColor(group.items.map((m) => colorOf(m.contributor.id))),
        ariaLabel: `${group.place.name}: ${plural(group.items.length, "mission")}${waiting ? `, ${waiting} waiting for volunteers` : ""}`,
      };
    });
    const routes: MapRoute[] = [];
    const sites = new Map<string, MapSite>();
    for (const m of shown) {
      if (!m.origin) continue;
      const from: [number, number] = [m.origin.longitude, m.origin.latitude];
      const to: [number, number] = [
        m.request.location.longitude,
        m.request.location.latitude,
      ];
      if ((from[0] - to[0]) ** 2 + (from[1] - to[1]) ** 2 > 0.0000004) {
        routes.push({
          id: m.id,
          from,
          to,
          color: colorOf(m.contributor.id),
          moving: m.status === "IN_PROGRESS",
        });
      }
      if (!sites.has(m.origin.id))
        sites.set(m.origin.id, {
          id: m.origin.id,
          latitude: m.origin.latitude,
          longitude: m.origin.longitude,
          label: `${m.contributor.name} · ${m.origin.name}`,
        });
    }
    return { pins, routes, sites: [...sites.values()] };
  }, [groups, shown, colorOf]);

  // `selected` is a place: choosing a mission flies to it; choosing it again zooms back out.
  function pick(id: string | null) {
    setSelected(id);
    if (id) mapRef.current?.focusPin(id);
    else mapRef.current?.showAll();
  }

  return (
    <section aria-labelledby="event-missions-heading" className="grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <p
            id="event-missions-heading"
            className="text-xs text-muted-foreground"
          >
            {isLead
              ? "Every organization's missions in this event."
              : "Your organization's missions in this event."}
          </p>
        </div>
        <FilterChips
          label="Which missions"
          options={VIEWS}
          value={view}
          onChange={(value) => {
            setView(value);
            setSelected(null);
          }}
        />
      </div>

      <div className="grid overflow-hidden rounded-sm border border-border bg-card lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="relative min-w-0 border-b border-border lg:border-r lg:border-b-0">
          <MalaysiaMap
            className="h-80 sm:h-120"
            handleRef={mapRef}
            pins={pins}
            routes={routes}
            sites={sites}
            selectedId={selected}
            onSelect={(id) => {
              setSelected(id);
              if (!id) mapRef.current?.showAll();
            }}
            fitToPins
            renderTooltip={(pin) => {
              const group = groups.find((g) => g.id === pin.id);
              return (
                group && (
                  <span className="grid gap-0.5 text-left">
                    <span className="font-medium">{group.place.name}</span>
                    {group.items.map((m) => (
                      <span
                        key={m.id}
                        className="flex items-center gap-1.5 text-xs text-muted-foreground"
                      >
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ background: colorOf(m.contributor.id) }}
                          aria-hidden="true"
                        />
                        {m.item.description} · {STATUS[m.status]}
                      </span>
                    ))}
                  </span>
                )
              );
            }}
          />
          <p className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-sm border border-border bg-card/95 px-3 py-1.5 text-xs text-muted-foreground">
            <WarehouseIcon
              className="size-3.5 text-foreground"
              aria-hidden="true"
            />
            Stock site · routes are shown, not tracked
          </p>
        </div>

        <div className="flex min-w-0 flex-col max-lg:max-h-[28rem] lg:h-120">
          {/* The legend doubles as the organization filter. */}
          <div className="grid gap-2 border-b border-border px-3.5 py-3">
            <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              {orgFilter ? `${shown.length} of ${all.length}` : all.length}{" "}
              {view === "open" ? "ongoing" : "completed"}
            </span>
            {legend.length > 0 && (
              <div
                role="group"
                aria-label="Show one organization"
                className="flex flex-wrap gap-1.5"
              >
                {legend.map((org) => {
                  const on = orgFilter === org.id;
                  return (
                    <button
                      key={org.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setOrgFilter(on ? null : org.id);
                        pick(null);
                      }}
                      className={cn(
                        "flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        on
                          ? "border-foreground font-semibold text-foreground"
                          : "border-border text-muted-foreground hover:text-foreground",
                        orgFilter && !on && "opacity-55",
                      )}
                    >
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ background: colorOf(org.id) }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{org.name}</span>
                      <span className="font-mono tabular-nums">
                        {counts.get(org.id) ?? 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {missions.isLoading ? (
            <div className="grid gap-2 p-2.5" aria-busy="true">
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
            </div>
          ) : missions.isError ? (
            <div className="grid justify-items-start gap-2 px-3.5 py-6 text-sm text-muted-foreground">
              Couldn&apos;t load the missions.
              <Button
                variant="outline"
                size="sm"
                className="rounded-sm"
                onClick={() => void missions.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : shown.length === 0 ? (
            <p className="px-3.5 py-6 text-sm text-muted-foreground">
              {view === "open"
                ? "No missions on the move. They start when an owner accepts an allocation."
                : "No completed missions yet."}
            </p>
          ) : (
            <ul className="grid content-start gap-2 overflow-y-auto p-2.5">
              {shown.map((mission) => (
                <MissionItem
                  key={mission.id}
                  mission={mission}
                  color={colorOf(mission.contributor.id)}
                  active={selected === mission.request.location.id}
                  onPick={() =>
                    pick(
                      selected === mission.request.location.id
                        ? null
                        : mission.request.location.id,
                    )
                  }
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function MissionItem({
  mission,
  color,
  active,
  onPick,
}: {
  mission: Mission;
  color: string;
  active: boolean;
  onPick: () => void;
}) {
  const accepted = mission.volunteers.filter(
    (v) => v.status === "ACCEPTED",
  ).length;
  return (
    <li className="relative">
      <button
        type="button"
        onClick={onPick}
        aria-pressed={active}
        className={cn(
          "grid w-full gap-1 rounded-sm border border-l-4 p-3 pr-14 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          active ? "bg-secondary" : "hover:bg-secondary/50",
        )}
        style={{
          borderLeftColor: color,
          borderColor: active ? color : undefined,
        }}
      >
        <span className="truncate text-sm font-semibold">
          {mission.item.description}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {mission.contributor.name} → {mission.request.location.name}
        </span>
        <span className="flex flex-wrap gap-x-2 text-xs">
          <span
            className={
              mission.status === "CREATED"
                ? "font-medium text-foreground"
                : "text-muted-foreground"
            }
          >
            {STATUS[mission.status]}
          </span>
          <span className="text-muted-foreground">
            · {plural(accepted, "volunteer")}
          </span>
        </span>
      </button>
      <Link
        href={`/missions/${mission.id}`}
        className="absolute top-3 right-3 text-xs text-foreground underline underline-offset-4"
      >
        Open<span className="sr-only"> mission {mission.item.description}</span>
      </Link>
    </li>
  );
}
