"use client";

import { PlacePicker } from "@/components/forms/place-picker";
import { FieldError } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import type { AddSiteBody, Location } from "@/lib/api";
import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { AddSitePanel } from "./add-site-panel";

type SitePickerProps = {
  sites: Location[];
  value: string;
  onChange: (id: string) => void;
  error?: string;
  /** Saves a new site of the organization's own. */
  onAddSite: (body: AddSiteBody) => Promise<Location>;
};

const MAX_SITES = 10;

/**
 * Choose where stock is kept, on the map or the list beneath (`PlacePicker`). An organization with no sites adds one
 * here first; the new site is then chosen.
 */
export function SitePicker({
  sites,
  value,
  onChange,
  error,
  onAddSite,
}: SitePickerProps) {
  const [addingMore, setAddingMore] = useState(false);

  const added = (site: Location) => {
    setAddingMore(false);
    onChange(site.id);
  };

  if (sites.length === 0 || addingMore) {
    return (
      <div className="grid gap-2">
        <AddSitePanel
          onAdd={onAddSite}
          onAdded={added}
          onCancel={sites.length ? () => setAddingMore(false) : undefined}
        />
        {error && sites.length === 0 && (
          <FieldError>Add a site first, then choose it.</FieldError>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <PlacePicker
        places={sites}
        value={value}
        onChange={onChange}
        label="Site"
        error={error}
      />
      {sites.length < MAX_SITES && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-self-start rounded-sm"
          onClick={() => setAddingMore(true)}
        >
          <PlusIcon aria-hidden="true" />
          Add another site
        </Button>
      )}
    </div>
  );
}
