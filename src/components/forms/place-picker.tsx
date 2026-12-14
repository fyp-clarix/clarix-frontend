"use client";

import { MalaysiaMap, type MapPin } from "@/components/display/malaysia-map";
import { Input } from "@/components/ui/input";
import { FieldError } from "@/components/ui/field";
import type { Location } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CheckIcon, MapPinIcon, SearchIcon } from "lucide-react";
import { useId, useState } from "react";

type PlacePickerProps = {
  places: Location[];
  value: string;
  onChange: (id: string) => void;
  /** The radio group's name for screen readers, e.g. "Site" or "Place". */
  label: string;
  error?: string;
  disabled?: boolean;
};

// Past this many places the list gets a search box.
const SEARCH_FROM = 8;

/**
 * Choose one place: a pin per place on the map, with the same places as a list beneath for keyboards. Choosing on
 * either marks the other. Used for where stock is kept and where a request is.
 */
export function PlacePicker({ places, value, onChange, label, error, disabled }: PlacePickerProps) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q
    ? places.filter((p) => [p.name, p.area, p.publicAddress].some((text) => text?.toLowerCase().includes(q)))
    : places;
  // Keep the chosen place in the list while searching, so the choice stays visible.
  const chosen = places.find((p) => p.id === value);
  const listed = chosen && !shown.includes(chosen) ? [chosen, ...shown] : shown;

  const pins: MapPin[] = places.map((place) => ({
    id: place.id,
    latitude: place.latitude,
    longitude: place.longitude,
    label: place.name,
    count: 1,
    attention: false,
    color: place.id === value ? "var(--primary)" : undefined,
    ariaLabel: place.name,
  }));

  const choose = (id: string) => !disabled && onChange(id);

  return (
    <div className="grid gap-3">
      <div className={cn("overflow-hidden rounded-sm border bg-card", error ? "border-destructive" : "border-border")}>
        <MalaysiaMap
          className="h-60"
          pins={pins}
          selectedId={value || null}
          onSelect={(id) => id && choose(id)}
          fitToPins
          renderTooltip={(pin) => {
            const place = places.find((p) => p.id === pin.id);
            return (
              place && (
                <span className="grid gap-0.5 text-left">
                  <span className="font-medium">{place.name}</span>
                  {place.area && <span className="text-xs text-muted-foreground">{place.area}</span>}
                </span>
              )
            );
          }}
        />
      </div>
      {places.length > SEARCH_FROM && (
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor={searchId} className="sr-only">
            Search places
          </label>
          <Input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            placeholder="Search by name, town or address"
            autoComplete="off"
            className="h-10 rounded-sm pl-9"
          />
        </div>
      )}
      <ul role="radiogroup" aria-label={label} aria-invalid={!!error} className="grid max-h-52 gap-1 overflow-y-auto">
        {listed.map((place) => {
          const on = place.id === value;
          return (
            <li key={place.id}>
              <button
                type="button"
                role="radio"
                aria-checked={on}
                disabled={disabled}
                onClick={() => choose(place.id)}
                className={cn(
                  "flex w-full items-start gap-2.5 rounded-sm border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60",
                  on ? "border-foreground bg-secondary" : "border-border hover:border-foreground/40",
                )}
              >
                <MapPinIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="text-sm font-medium">{place.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{place.area ? `${place.area} · ${place.publicAddress}` : place.publicAddress}</span>
                </span>
                {on && <CheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
        {listed.length === 0 && <li className="px-1 py-2 text-sm text-muted-foreground">No place matches &ldquo;{query.trim()}&rdquo;.</li>}
      </ul>
      {chosen ? (
        <p className="sr-only" aria-live="polite">
          {chosen.name} chosen
        </p>
      ) : null}
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}
