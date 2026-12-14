"use client";

import {
  AddressLookupNote,
  MalaysiaMap,
  type MapPin,
} from "@/components/display/malaysia-map";
import { Button } from "@/components/ui/button";
import { TextField } from "@/features/auth/components/form-parts";
import {
  ApiError,
  errorMessage,
  type AddSiteBody,
  type Location,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import {
  MALAYSIA_EXTENT,
  siteSchema,
  type SiteValues,
} from "../../../form-schemas";
import { useAddressLookup } from "../../../hooks/use-address-lookup";

const EMPTY: SiteValues = {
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
const round = (n: number) => Math.round(n * 1e6) / 1e6;

type AddSitePanelProps = {
  onAdd: (body: AddSiteBody) => Promise<Location>;
  /** Called with the new site once it is saved, so the caller can choose it. */
  onAdded: (site: Location) => void;
  /** Shown when the organization already has sites: goes back to choosing one. */
  onCancel?: () => void;
};

/**
 * Adds one of the organization's sites from inside another form: a name, an address and a point placed by clicking
 * the map. It is not a <form> of its own (forms can't nest), so Enter and the button save it directly.
 */
export function AddSitePanel({ onAdd, onAdded, onCancel }: AddSitePanelProps) {
  const form = useForm<SiteValues, unknown, AddSiteBody>({
    resolver: zodResolver(siteSchema),
    defaultValues: EMPTY,
  });
  const { control, setValue } = form;
  const [latitude, longitude] = useWatch({
    control,
    name: ["latitude", "longitude"],
  });
  const [outside, setOutside] = useState(false);
  const lookup = useAddressLookup();
  const [saving, setSaving] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const pointError =
    form.formState.errors.latitude?.message ??
    form.formState.errors.longitude?.message;

  const pins: MapPin[] =
    latitude !== null &&
    longitude !== null &&
    latitude !== undefined &&
    longitude !== undefined
      ? [
          {
            id: "new",
            latitude,
            longitude,
            label: "New site",
            count: 1,
            attention: true,
            ariaLabel: "The new site",
          },
        ]
      : [];

  function place(point: { latitude: number; longitude: number }) {
    if (!inMalaysia(point.latitude, point.longitude)) return setOutside(true);
    setOutside(false);
    const latitude = round(point.latitude);
    const longitude = round(point.longitude);
    setValue("latitude", latitude, { shouldValidate: true });
    setValue("longitude", longitude, { shouldValidate: true });
    // Prefill the address and town from the point, but never over what the user typed; the name stays theirs.
    void lookup.lookUp(latitude, longitude, ({ address, area }) => {
      if (!form.getFieldState("publicAddress").isDirty)
        setValue("publicAddress", address, { shouldValidate: true });
      if (!form.getFieldState("area").isDirty) setValue("area", area ?? "");
    });
  }

  const save = form.handleSubmit(async (body) => {
    setSaving(true);
    setRefusal(null);
    try {
      const site = await onAdd(body);
      form.reset(EMPTY);
      lookup.reset();
      onAdded(site);
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 400 || error.status === 409)
      )
        setRefusal(error.messages[0] ?? "Couldn't add the site.");
      else
        toast.error(errorMessage(error, "Couldn't add the site. Try again."));
    } finally {
      setSaving(false);
    }
  });

  // Enter in a field saves the site rather than moving the outer form on.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
      event.preventDefault();
      void save();
    }
  };

  return (
    <div
      className="grid gap-3 rounded-sm border border-border bg-card p-3.5"
      onKeyDown={onKeyDown}
    >
      <div className="grid gap-0.5">
        <p className="text-sm font-semibold">
          {onCancel ? "Add another site" : "Add your first site"}
        </p>
        <p className="text-xs text-muted-foreground">
          A warehouse, office or hall where you keep stock. A public place,
          never a home.
        </p>
      </div>
      <MalaysiaMap
        className="h-56 rounded-sm border border-border"
        pins={pins}
        selectedId={pins.length ? "new" : null}
        onSelect={() => {}}
        renderTooltip={(pin) => <span className="text-xs">{pin.label}</span>}
        onPick={place}
      />
      <p
        className={cn(
          "text-xs",
          outside || pointError ? "text-destructive" : "text-muted-foreground",
        )}
        aria-live="polite"
      >
        {outside
          ? "That point is outside Malaysia. Click within Malaysia."
          : (pointError ??
            (pins.length
              ? `Placed at ${latitude?.toFixed(4)}, ${longitude?.toFixed(4)}. Click again to move it.`
              : "Click the map to place the site. Zoom in to be precise."))}
      </p>
      <AddressLookupNote state={lookup.state} />
      <TextField
        control={control}
        name="name"
        id="new-site-name"
        label="Site name"
        autoComplete="off"
        placeholder="Kuantan warehouse"
      />
      <TextField
        control={control}
        name="publicAddress"
        id="new-site-publicAddress"
        label="Address"
        autoComplete="off"
        placeholder="Jalan Gambut, Kuantan, Pahang"
      />
      <TextField
        control={control}
        name="area"
        id="new-site-area"
        label="Town or district (optional)"
        autoComplete="off"
        placeholder="Kuantan"
      />
      {refusal && (
        <p className="text-sm text-destructive" role="alert">
          {refusal}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            className="rounded-sm"
            disabled={saving}
            onClick={onCancel}
          >
            Back to sites
          </Button>
        )}
        <Button
          type="button"
          className="rounded-sm"
          disabled={saving}
          aria-busy={saving}
          onClick={() => void save()}
        >
          {saving ? (
            <Loader2Icon
              className="motion-safe:animate-spin"
              aria-hidden="true"
            />
          ) : (
            <PlusIcon aria-hidden="true" />
          )}
          Add site
        </Button>
      </div>
    </div>
  );
}
