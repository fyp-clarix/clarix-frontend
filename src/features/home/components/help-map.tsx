"use client";

import { CategoryChip } from "@/components/display/category-chip";
import { MalaysiaMap, type MalaysiaMapHandle, type MapPin } from "@/components/display/malaysia-map";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePublicPlaces } from "@/features/request/queries";
import type { PublicPlace } from "@/lib/api";
import { plural } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { ArrowRightIcon, MapPinOffIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { eventColors, sectionTitle } from "../lib/event-colors";

const keyOf = (place: PublicPlace) => `${place.event.id}:${place.location.id}`;

/**
 * Every place with a request in an active event, coloured by event. Event chips narrow the pins; choosing a pin
 * flies to its streets and opens a small card on the map. The map stands alone here, with no side panel.
 */
export function HelpMap() {
  const places = usePublicPlaces();
  const [eventId, setEventId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const mapRef = useRef<MalaysiaMapHandle>(null);

  const all = useMemo(() => places.data ?? [], [places.data]);
  const events = useMemo(() => [...new Map(all.map((place) => [place.event.id, place.event])).values()], [all]);
  const colors = useMemo(() => eventColors(events.map((event) => event.id)), [events]);
  const shown = eventId ? all.filter((place) => place.event.id === eventId) : all;
  const chosen = all.find((place) => keyOf(place) === selected) ?? null;

  const pins: MapPin[] = shown.map((place) => ({
    id: keyOf(place),
    latitude: place.location.latitude,
    longitude: place.location.longitude,
    label: place.location.name,
    count: place.openRequestCount,
    attention: place.needsHelp,
    color: colors.get(place.event.id),
    ariaLabel: `${place.location.name}, ${place.event.title}: ${plural(place.openRequestCount, "open request")}${place.needsHelp ? ", still needs help" : ""}`,
  }));

  const pickEvent = (id: string | null) => {
    setEventId(id);
    setSelected(null);
    mapRef.current?.showAll();
  };

  const chip = "inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-[13px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

  return (
    <section aria-labelledby="home-map" className="grid gap-4">
      <div>
        <h2 id="home-map" className={sectionTitle}>Where help is needed</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">Every place with a request in an active event. A red ring means something there still needs help.</p>
      </div>

      {places.isLoading ? (
        <Skeleton className="h-96 rounded-sm" aria-busy="true" />
      ) : places.isError ? (
        <p className="rounded-sm border border-border bg-card px-4 py-5 text-sm text-muted-foreground">
          Couldn&apos;t load the map of active events.{" "}
          <button type="button" className="text-foreground underline underline-offset-4" onClick={() => places.refetch()}>
            Retry
          </button>
        </p>
      ) : (
        <div className="overflow-hidden rounded-sm border border-border bg-card">
          {events.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto border-b border-border px-3 py-2.5" role="group" aria-label="Show one event">
              <button type="button" aria-pressed={eventId === null} onClick={() => pickEvent(null)} className={cn(chip, eventId === null ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground")}>
                All events
              </button>
              {events.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  aria-pressed={eventId === event.id}
                  onClick={() => pickEvent(eventId === event.id ? null : event.id)}
                  className={cn(chip, eventId === event.id ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground")}
                >
                  <span className="size-2 rounded-full" style={{ background: colors.get(event.id) }} aria-hidden="true" />
                  {event.title}
                </button>
              ))}
            </div>
          )}
          <div className="relative">
            <MalaysiaMap className="h-80 sm:h-[26rem]" handleRef={mapRef} pins={pins} selectedId={selected} onSelect={setSelected} renderTooltip={(pin) => {
              const place = all.find((p) => keyOf(p) === pin.id);
              return place && (
                <span className="grid gap-0.5 text-left">
                  <span className="font-medium">{place.location.name}</span>
                  <span className="text-xs text-muted-foreground">{place.event.title} · {plural(place.openRequestCount, "open request")}</span>
                </span>
              );
            }} />
            {events.length === 0 && (
              <div className="absolute inset-x-4 top-1/2 grid -translate-y-1/2 justify-items-center gap-1.5 rounded-sm border border-dashed border-border bg-card/95 px-5 py-6 text-center text-sm text-muted-foreground">
                <MapPinOffIcon className="size-6" aria-hidden="true" />
                <p className="font-medium text-foreground">No places need help right now</p>
                <p>Pins appear when an active event has requests.</p>
              </div>
            )}
            {chosen && (
              <div role="dialog" aria-label={chosen.location.name} className="absolute bottom-3 left-3 z-30 grid w-[min(17rem,calc(100%-1.5rem))] gap-2 rounded-sm border border-border bg-background p-3.5 shadow-lg">
                <button type="button" aria-label="Close" onClick={() => setSelected(null)} className="absolute top-2 right-2 grid size-7 place-items-center rounded-sm text-muted-foreground hover:bg-secondary hover:text-foreground">
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
                <p className="min-w-0 pr-7 text-sm leading-snug font-semibold wrap-break-word">{chosen.location.name}</p>
                <p className="flex min-w-0 items-start gap-1.5 text-xs text-muted-foreground">
                  <span className="mt-1 size-2 shrink-0 rounded-full" style={{ background: colors.get(chosen.event.id) }} aria-hidden="true" />
                  <span className="line-clamp-2 min-w-0 wrap-break-word">{[chosen.location.area, chosen.event.title].filter(Boolean).join(" · ")}</span>
                </p>
                <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
                  <span className="mr-1">
                    <b className="font-mono tabular-nums">{chosen.openRequestCount}</b> open
                  </span>
                  {chosen.neededCategories.length ? chosen.neededCategories.slice(0, 5).map((code) => <CategoryChip key={code} code={code} size="sm" />) : <span className="text-xs text-muted-foreground">Everything here is committed</span>}
                </div>
                <Link href={`/events/${chosen.event.id}`} className={cn(buttonVariants({ size: "sm" }), "mt-1 w-max rounded-sm")}>
                  View event <ArrowRightIcon aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
