"use client";

import {
  MalaysiaMap,
  type MapRoute,
  type MapSite,
} from "@/components/display/malaysia-map";
import type { Mission } from "@/lib/api";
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
        className="h-64 sm:h-80"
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
      <p className="pointer-events-none absolute bottom-3 left-3 rounded-sm border border-border bg-card/95 px-3 py-1.5 text-xs text-muted-foreground">
        {origin ? `${origin.name} → ${location.name}` : location.name}
      </p>
    </section>
  );
}
