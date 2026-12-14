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
import type { Mission } from "@/lib/api";
import { plural } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { WarehouseIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useOrgSites, usePlaces, useStockRows } from "../../queries/missions";

const COLORS = { IN_PROGRESS: "#7e5f2a", CREATED: "#4f667b" } as const;
const STATUS = {
  CREATED: "Waiting for volunteers",
  IN_PROGRESS: "On the way",
} as const;

// Squared distance in degrees: enough to pick the nearest of a few sites.
const near = (a: [number, number], b: [number, number]) =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

/**
 * Ongoing missions on a map of Malaysia: a pin at each request place and an arc from the organization's nearest site
 * holding that kind of stock, with a dot running along it while the mission is on its way. Display only: nothing here
 * tracks where a volunteer really is.
 */
export function MissionsMap({
  orgId,
  missions,
}: {
  orgId: string;
  missions: Mission[];
}) {
  const places = usePlaces();
  const ownSites = useOrgSites(orgId);
  const stock = useStockRows(orgId);
  const [selected, setSelected] = useState<string | null>(null);
  const mapRef = useRef<MalaysiaMapHandle>(null);
  const ongoing = useMemo(
    () =>
      missions.filter(
        (m) => m.status === "CREATED" || m.status === "IN_PROGRESS",
      ),
    [missions],
  );

  // One pin per place: several missions to one shelter share it, and its number counts them. Each mission keeps its
  // own route from the nearest site.
  const groups = useMemo(
    () => groupByPlace(ongoing, (m) => m.request.location),
    [ongoing],
  );
  const { pins, routes } = useMemo(() => {
    // Stock is at the organization's own sites (or shared places, without any); request places come with the mission.
    const where = new Map(
      [...(places.data ?? []), ...(ownSites.data ?? [])].map((p) => [
        p.id,
        [p.longitude, p.latitude] as [number, number],
      ]),
    );
    const pins: MapPin[] = [];
    const routes: MapRoute[] = [];
    for (const group of groups) {
      const to: [number, number] = [
        group.place.longitude,
        group.place.latitude,
      ];
      const waiting = group.items.filter((m) => m.status === "CREATED").length;
      pins.push({
        id: group.id,
        latitude: to[1],
        longitude: to[0],
        label: group.place.name,
        count: group.items.length,
        attention: waiting > 0,
        // Missions on the way and waiting at one place split the pin into both colours.
        color: splitColor(
          group.items.map((m) => COLORS[m.status as keyof typeof COLORS]),
        ),
        ariaLabel: `${group.place.name}: ${plural(group.items.length, "mission")}${waiting ? `, ${waiting} waiting for volunteers` : ""}`,
      });
      for (const mission of group.items) {
        // The site its stock left from; for older portions without one, the nearest site holding that kind of stock.
        const sites = (stock.data?.items ?? [])
          .filter((row) => row.category.code === mission.item.category.code)
          .map((row) => where.get(row.location.id))
          .filter((p): p is [number, number] => !!p);
        const from = mission.origin
          ? ([mission.origin.longitude, mission.origin.latitude] as [
              number,
              number,
            ])
          : sites.sort((a, b) => near(a, to) - near(b, to))[0];
        // Only a start on the very spot (within about 70 m) has no route; a short trip in town still shows one.
        if (from && near(from, to) > 0.0000004)
          routes.push({
            id: mission.id,
            from,
            to,
            color: COLORS[mission.status as keyof typeof COLORS],
            moving: mission.status === "IN_PROGRESS",
          });
      }
    }
    return { pins, routes };
  }, [groups, places.data, ownSites.data, stock.data]);

  // Every site where the organization holds stock, whether or not a route starts there, so the routes have a visible start.
  const sites = useMemo(() => {
    const where = new Map(
      [...(places.data ?? []), ...(ownSites.data ?? [])].map((p) => [p.id, p]),
    );
    const seen = new Map<string, MapSite>();
    for (const row of stock.data?.items ?? []) {
      const place = where.get(row.location.id);
      if (place && !seen.has(place.id))
        seen.set(place.id, {
          id: place.id,
          latitude: place.latitude,
          longitude: place.longitude,
          label: `Your site · ${row.location.name}`,
        });
    }
    return [...seen.values()];
  }, [places.data, ownSites.data, stock.data]);

  // `selected` is a place. Picking a mission in the list flies to its place; deselecting (in the list, or the pin
  // again) zooms back out. Every mission at the selected place is highlighted in the list.
  function pick(id: string | null) {
    setSelected(id);
    if (id) mapRef.current?.focusPin(id);
    else mapRef.current?.showAll();
  }

  // The map flies to a pin by itself when it's clicked, so only the deselect needs handling here.
  function pickOnMap(id: string | null) {
    setSelected(id);
    if (!id) mapRef.current?.showAll();
  }

  return (
    <section
      aria-label="Ongoing missions on the map"
      className="grid overflow-hidden rounded-sm border border-border bg-card lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <div className="relative min-w-0 border-b border-border lg:border-r lg:border-b-0">
        <MalaysiaMap
          className="h-80 sm:h-110"
          handleRef={mapRef}
          pins={pins}
          routes={routes}
          sites={sites}
          selectedId={selected}
          onSelect={pickOnMap}
          fitToPins
          renderTooltip={(pin) => {
            const group = groups.find((g) => g.id === pin.id);
            return (
              group && (
                <span className="grid gap-0.5 text-left">
                  <span className="font-medium">{group.place.name}</span>
                  {group.items.map((m) => (
                    <span key={m.id} className="text-xs text-muted-foreground">
                      {m.item.description} ·{" "}
                      {STATUS[m.status as keyof typeof STATUS]}
                    </span>
                  ))}
                </span>
              )
            );
          }}
        />
        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-4 gap-y-1 rounded-sm border border-border bg-card/95 px-3 py-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-full"
              style={{ background: COLORS.IN_PROGRESS }}
              aria-hidden="true"
            />
            On the way
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-full"
              style={{ background: COLORS.CREATED }}
              aria-hidden="true"
            />
            Waiting for volunteers
          </span>
          <span className="flex items-center gap-1.5">
            <WarehouseIcon
              className="size-3.5 text-foreground"
              aria-hidden="true"
            />
            Your site
          </span>
          <span>– – from your nearest site (shown, not tracked)</span>
        </div>
      </div>
      <div className="flex min-w-0 flex-col max-lg:max-h-80 lg:h-110">
        <div className="border-b border-border px-3.5 py-3 font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          Ongoing · {ongoing.length}
        </div>
        {ongoing.length === 0 ? (
          <p className="px-3.5 py-6 text-sm text-muted-foreground">
            No missions on the move right now.
          </p>
        ) : (
          <ul className="grid content-start gap-2 overflow-y-auto p-2.5">
            {ongoing.map((mission) => (
              <li key={mission.id} className="relative">
                <button
                  type="button"
                  onClick={() =>
                    pick(
                      selected === mission.request.location.id
                        ? null
                        : mission.request.location.id,
                    )
                  }
                  aria-pressed={selected === mission.request.location.id}
                  className={cn(
                    "grid w-full gap-1 rounded-sm border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    selected === mission.request.location.id
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-foreground/40",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">
                      {mission.item.description}
                    </span>
                    <span
                      className="shrink-0 text-xs"
                      style={{
                        color: COLORS[mission.status as keyof typeof COLORS],
                      }}
                    >
                      {STATUS[mission.status as keyof typeof STATUS]}
                    </span>
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    To {mission.request.location.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {plural(
                      mission.volunteers.filter((v) => v.status === "ACCEPTED")
                        .length,
                      "volunteer",
                    )}{" "}
                    accepted
                  </span>
                </button>
                <Link
                  href={`/missions/${mission.id}`}
                  className="absolute right-3 bottom-3 text-xs text-foreground underline underline-offset-4"
                >
                  Open
                  <span className="sr-only">
                    {" "}
                    mission {mission.item.description}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
