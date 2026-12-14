"use client";

import {
  AddressLookupNote,
  MalaysiaMap,
  type MapPin,
} from "@/components/display/malaysia-map";
import { TextField } from "@/features/auth/components/form-parts";
import { MALAYSIA_EXTENT } from "@/features/organization/form-schemas";
import { useAddressLookup } from "@/features/organization/hooks/use-address-lookup";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { useWatch, type Control, type UseFormReturn } from "react-hook-form";
import type { RequestPlaceValues } from "../../form-schemas";

const inMalaysia = (latitude: number, longitude: number) =>
  latitude >= MALAYSIA_EXTENT.latitude[0] &&
  latitude <= MALAYSIA_EXTENT.latitude[1] &&
  longitude >= MALAYSIA_EXTENT.longitude[0] &&
  longitude <= MALAYSIA_EXTENT.longitude[1];
const round = (n: number) => Math.round(n * 1e6) / 1e6;

// Any form with a `place` group: the new-request form and the edit dialog.
type WithPlace = { place: RequestPlaceValues };

type RequestPlaceFieldProps = {
  form: UseFormReturn<WithPlace, unknown, unknown>;
  /** Fixed once an item has a contribution: the map and fields only show it. */
  disabled?: boolean;
  disabledHint?: string;
  /** Prefix for the field ids, when two forms on a page could share them. */
  idPrefix?: string;
};

/**
 * Where the request is: click the map to drop a pin anywhere in Malaysia (2026-12-14). The address and town are
 * looked up from the point and filled in unless the requester already typed them; both stay editable.
 */
export function RequestPlaceField({
  form,
  disabled,
  disabledHint,
  idPrefix = "place",
}: RequestPlaceFieldProps) {
  const control = form.control as unknown as Control<WithPlace>;
  const { setValue, getFieldState } = form;
  const [latitude, longitude] = useWatch({
    control,
    name: ["place.latitude", "place.longitude"],
  });
  const [outside, setOutside] = useState(false);
  const lookup = useAddressLookup();
  const errors = form.formState.errors.place;
  const pointError = errors?.latitude?.message ?? errors?.longitude?.message;
  const placed = latitude != null && longitude != null;

  const pins: MapPin[] = placed
    ? [
        {
          id: "request",
          latitude,
          longitude,
          label: "The request",
          count: 1,
          attention: true,
          ariaLabel: "Where the request is",
        },
      ]
    : [];

  function pick(point: { latitude: number; longitude: number }) {
    if (disabled) return;
    if (!inMalaysia(point.latitude, point.longitude)) return setOutside(true);
    setOutside(false);
    const lat = round(point.latitude);
    const lon = round(point.longitude);
    setValue("place.latitude", lat, {
      shouldValidate: true,
      shouldDirty: true,
    });
    setValue("place.longitude", lon, {
      shouldValidate: true,
      shouldDirty: true,
    });
    // Prefill from the point, but never over what the requester typed after the last lookup.
    void lookup.lookUp(lat, lon, ({ address, area }) => {
      if (!getFieldState("place.publicAddress").isDirty)
        setValue("place.publicAddress", address, { shouldValidate: true });
      if (!getFieldState("place.area").isDirty)
        setValue("place.area", area ?? "");
    });
  }

  return (
    <fieldset className="grid gap-3" id={`${idPrefix}-field`}>
      <legend className="mb-1 text-sm font-medium">Where is it needed?</legend>
      <p className="-mt-1 text-xs text-muted-foreground">
        {disabled
          ? disabledHint
          : "Click the map at a public spot near the need, such as a relief centre, school or road. Never a home: the place is public."}
      </p>
      <div
        className={cn(
          "overflow-hidden rounded-sm border bg-card",
          pointError || outside ? "border-destructive" : "border-border",
        )}
      >
        <MalaysiaMap
          className="h-64"
          pins={pins}
          selectedId={placed ? "request" : null}
          onSelect={() => {}}
          fitToPins={placed}
          renderTooltip={(pin) => <span className="text-xs">{pin.label}</span>}
          onPick={disabled ? undefined : pick}
        />
      </div>
      {!disabled && (
        <p
          className={cn(
            "text-xs",
            outside || pointError
              ? "text-destructive"
              : "text-muted-foreground",
          )}
          aria-live="polite"
        >
          {outside
            ? "That point is outside Malaysia. Click within Malaysia."
            : (pointError ??
              (placed
                ? `Placed at ${latitude.toFixed(4)}, ${longitude.toFixed(4)}. Click again to move it.`
                : "Zoom in to be precise."))}
        </p>
      )}
      <AddressLookupNote state={lookup.state} />
      <TextField
        control={control}
        name="place.publicAddress"
        id={`${idPrefix}-publicAddress`}
        label="Address"
        autoComplete="off"
        placeholder="Jalan Hamzah, Kota Bharu, Kelantan"
        disabled={disabled}
      />
      <TextField
        control={control}
        name="place.area"
        id={`${idPrefix}-area`}
        label="Town or district (optional)"
        autoComplete="off"
        placeholder="Kota Bharu"
        disabled={disabled}
      />
    </fieldset>
  );
}
