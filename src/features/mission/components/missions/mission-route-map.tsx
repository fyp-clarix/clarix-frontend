"use client";

import {
  MalaysiaMap,
  type MapRoute,
  type MapSite,
} from "@/components/display/malaysia-map";
import type { Mission } from "@/lib/api";
import { MapPinIcon, WarehouseIcon } from "lucide-react";
import { useMemo, useState } from "react";

const COLOR = {
  CREATED: "#4f667b",
  IN_PROGRESS: "#7e5f2a",
  COMPLETED: "#3f6b4f",
  CANCELLED: "#8a8580",
} as const;

/**
 * One mission on the map: the request place, and the route from the site its stock left from, with a dot running
 * along it while the mission is on its way. Display only: nothing here tracks where a volunteer really is.
 */
export function MissionRouteMap({ mission }: { mission: Mission }) {
  const color = COLOR[mission.status as keyof typeof COLOR] ?? COLOR.CREATED;
  const { location } = mission.request;
  const origin = mission.origin;
  const [selected, setSelected] = useState<string | null>(null);

  const { routes, sites } = useMemo(() => {
    const routes: MapRoute[] = [];
    const sites: MapSite[] = [];
    if (origin) {
      const from: [number, number] = [origin.longitude, origin.latitude];
      const to: [number, number] = [location.longitude, location.latitude];
      if ((from[0] - to[0]) ** 2 + (from[1] - to[1]) ** 2 > 0.0000004)
        routes.push({
          id: mission.id,
          from,
          to,
          color,
          moving: mission.status === "IN_PROGRESS",
        });
      sites.push({
        id: origin.id,
        latitude: origin.latitude,
        longitude: origin.longitude,
        label: `${mission.contributor.name} · ${origin.name}`,
      });
    }
    return { routes, sites };
  }, [
    origin,
    location,
    mission.id,
    mission.status,
    mission.contributor.name,
    color,
  ]);

  return (
    <section
      aria-label="Route"
      className="relative overflow-hidden rounded-md border border-border bg-card"
    >
      <MalaysiaMap
        className="h-80 sm:h-96"
        pins={[
          {
            id: location.id,
            latitude: location.latitude,
            longitude: location.longitude,
            label: location.name,
            color,
            count: 1,
            attention: false,
            ariaLabel: `Delivers to ${location.name}`,
          },
        ]}
        routes={routes}
        sites={sites}
        selectedId={selected}
        onSelect={setSelected}
        fitToPins
        renderTooltip={() => (
          <span className="grid gap-0.5 text-left">
            <span className="font-medium">{location.name}</span>
            <span className="text-xs text-muted-foreground">
              {location.publicAddress}
            </span>
          </span>
        )}
      />
      {/* The route in words, over the map: where it leaves from and where it goes. */}
      <div className="pointer-events-none absolute bottom-3 left-3 grid max-w-[min(20rem,calc(100%-4.5rem))] gap-2.5 rounded-md border border-border bg-card px-3.5 py-3 shadow-lg">
        <p className="font-mono text-[10.5px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          Route
        </p>
        <ol className="grid">
          {origin && (
            <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2.5">
              <span className="grid justify-items-center" aria-hidden="true">
                <span className="grid size-7 place-items-center rounded-full bg-foreground text-background">
                  <WarehouseIcon className="size-3.5" />
                </span>
                <span className="min-h-3 flex-1 border-l-2 border-dotted border-foreground/40" />
              </span>
              <span className="grid content-start gap-0.5 pb-2.5">
                <span className="text-[11px] text-muted-foreground">
                  Pickup
                </span>
                <span className="text-sm leading-tight font-semibold text-foreground">
                  {origin.name}
                </span>
              </span>
            </li>
          )}
          <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2.5">
            <span
              className="grid size-7 place-items-center rounded-full text-white"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            >
              <MapPinIcon className="size-3.5" />
            </span>
            <span className="grid content-start gap-0.5">
              <span className="text-[11px] text-muted-foreground">
                Drop-off
              </span>
              <span className="text-sm leading-tight font-semibold text-foreground">
                {location.name}
              </span>
              <span className="text-xs text-muted-foreground">
                {location.publicAddress}
              </span>
            </span>
          </li>
        </ol>
      </div>
    </section>
  );
}
