"use client";

import {
  AddressLookupNote,
  MalaysiaMap,
  type MapPin,
} from "@/components/display/malaysia-map";
import { Button } from "@/components/ui/button";
import { TextField } from "@/features/auth/components/form-parts";
import { cn } from "@/lib/utils";
import { MapPinIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import {
  useFieldArray,
  useFormState,
  useWatch,
  type Control,
  type UseFormGetFieldState,
  type UseFormSetValue,
} from "react-hook-form";
import {
  MALAYSIA_EXTENT,
  type ApplyOutput,
  type ApplyValues,
} from "../../form-schemas";
import { useAddressLookup } from "../../hooks/use-address-lookup";

const MAX_SITES = 10;
const EMPTY_SITE = {
  name: "",
  publicAddress: "",
  area: "",
  latitude: null,
  longitude: null,
};
const inMalaysia = (latitude: number, longitude: number) =>
  latitude >= MALAYSIA_EXTENT.latitude[0] &&
  latitude <= MALAYSIA_EXTENT.latitude[1] &&
  longitude >= MALAYSIA_EXTENT.longitude[0] &&
  longitude <= MALAYSIA_EXTENT.longitude[1];

type SiteFieldsProps = {
  control: Control<ApplyValues, unknown, ApplyOutput>;
  setValue: UseFormSetValue<ApplyValues>;
  getFieldState: UseFormGetFieldState<ApplyValues>;
};

/**
 * The application's optional sites: each a name, an address and a point placed by clicking the map. The site being
 * placed is the highlighted one; a click on the map moves its pin.
 */
export function SiteFields({
  control,
  setValue,
  getFieldState,
}: SiteFieldsProps) {
  const { fields, append, remove } = useFieldArray({ control, name: "sites" });
  const sites = useWatch({ control, name: "sites" }) ?? [];
  const { errors } = useFormState({ control, name: "sites" });
  const [placing, setPlacing] = useState(0);
  const [outside, setOutside] = useState(false);
  const active = Math.min(placing, fields.length - 1);
  const lookup = useAddressLookup();
  // The site whose address is being (or was last) looked up; its card shows how that went.
  const [lookedUp, setLookedUp] = useState<number | null>(null);

  const pins: MapPin[] = sites.flatMap((site, index) =>
    site.latitude !== null &&
    site.longitude !== null &&
    site.latitude !== undefined &&
    site.longitude !== undefined
      ? [
          {
            id: String(index),
            latitude: site.latitude,
            longitude: site.longitude,
            label: site.name || `Site ${index + 1}`,
            count: index + 1,
            attention: index === active,
            ariaLabel: site.name || `Site ${index + 1}`,
          },
        ]
      : [],
  );

  function place({
    latitude,
    longitude,
  }: {
    latitude: number;
    longitude: number;
  }) {
    if (active < 0) return;
    if (!inMalaysia(latitude, longitude)) {
      setOutside(true);
      return;
    }
    setOutside(false);
    const round = (n: number) => Math.round(n * 1e6) / 1e6;
    const index = active;
    setValue(`sites.${index}.latitude`, round(latitude), {
      shouldValidate: true,
    });
    setValue(`sites.${index}.longitude`, round(longitude), {
      shouldValidate: true,
    });
    // Prefill the address and town from the point, never over what the user typed; the name stays theirs.
    setLookedUp(index);
    void lookup.lookUp(
      round(latitude),
      round(longitude),
      ({ address, area }) => {
        if (!getFieldState(`sites.${index}.publicAddress`).isDirty)
          setValue(`sites.${index}.publicAddress`, address, {
            shouldValidate: true,
          });
        if (!getFieldState(`sites.${index}.area`).isDirty)
          setValue(`sites.${index}.area`, area ?? "");
      },
    );
  }

  function add() {
    append(EMPTY_SITE);
    setPlacing(fields.length);
  }

  return (
    <fieldset className="grid gap-3">
      <legend className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        Sites (optional)
      </legend>
      <p className="mt-1 text-sm text-muted-foreground">
        Warehouses or halls where you keep relief stock
      </p>

      {fields.length > 0 && (
        <>
          <MalaysiaMap
            className="h-64 rounded-sm border border-border sm:h-72"
            pins={pins}
            selectedId={active >= 0 ? String(active) : null}
            onSelect={(id) => id !== null && setPlacing(Number(id))}
            renderTooltip={(pin) => (
              <span className="text-xs">{pin.label}</span>
            )}
            onPick={place}
          />
          <p
            className={cn(
              "text-xs",
              outside ? "text-destructive" : "text-muted-foreground",
            )}
            aria-live="polite"
          >
            {outside
              ? "That point is outside Malaysia. Click within Malaysia."
              : `Click the map to place site ${active + 1}. Zoom in to be precise.`}
          </p>
        </>
      )}

      <ul className="grid gap-3">
        {fields.map((field, index) => {
          const site = sites[index];
          const placed =
            site?.latitude !== null && site?.latitude !== undefined;
          const pointError = errors.sites?.[index]?.latitude?.message;
          return (
            <li
              key={field.id}
              className={cn(
                "grid gap-3 rounded-sm border bg-card p-3.5",
                index === active ? "border-foreground/50" : "border-border",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  Site {index + 1}
                </span>
                <span className="flex gap-1.5">
                  <Button
                    type="button"
                    variant={index === active ? "secondary" : "outline"}
                    size="sm"
                    className="rounded-sm"
                    onClick={() => setPlacing(index)}
                    aria-pressed={index === active}
                  >
                    <MapPinIcon aria-hidden="true" />
                    {placed ? "Move on map" : "Place on map"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="rounded-sm"
                    onClick={() => {
                      // Indexes shift on removal, so a lookup still running would fill the wrong site.
                      lookup.reset();
                      setLookedUp(null);
                      remove(index);
                    }}
                    aria-label={`Remove site ${index + 1}`}
                  >
                    <Trash2Icon aria-hidden="true" />
                  </Button>
                </span>
              </div>
              {lookedUp === index && lookup.state !== "idle" && (
                <AddressLookupNote state={lookup.state} />
              )}
              <TextField
                control={control}
                name={`sites.${index}.name`}
                label="Site name"
                autoComplete="off"
                placeholder="Kuantan warehouse"
              />
              <TextField
                control={control}
                name={`sites.${index}.publicAddress`}
                label="Address"
                autoComplete="off"
                placeholder="Jalan Gambut, Kuantan, Pahang"
              />
              <TextField
                control={control}
                name={`sites.${index}.area`}
                label="Town or district (optional)"
                autoComplete="off"
                placeholder="Kuantan"
              />
              <p
                className={cn(
                  "text-xs",
                  pointError ? "text-destructive" : "text-muted-foreground",
                )}
              >
                {pointError ??
                  (placed
                    ? `Placed at ${site.latitude?.toFixed(4)}, ${site.longitude?.toFixed(4)}`
                    : "Not placed yet")}
              </p>
            </li>
          );
        })}
      </ul>

      {fields.length < MAX_SITES && (
        <Button
          type="button"
          variant="outline"
          className="h-10 justify-self-start rounded-sm px-4"
          onClick={add}
        >
          <PlusIcon aria-hidden="true" />
          {fields.length ? "Add another site" : "Add a site"}
        </Button>
      )}
    </fieldset>
  );
}
