"use client";

import { Button } from "@/components/ui/button";
import { ArrowLeftIcon, TriangleAlertIcon } from "lucide-react";
import {
  formatQuantity,
  needsAttention,
  plural,
  type InventorySite,
} from "../../lib/inventory-stock";
import { CategoryChip, sectionLabel } from "./stock-parts";

type SitePanelProps = {
  sites: InventorySite[];
  selected: InventorySite | null;
  onSelect: (id: string | null) => void;
};

/** Beside the map: every site, or what one selected site holds. Also the non-map route to the same data. */
export function SitePanel({ sites, selected, onSelect }: SitePanelProps) {
  if (selected) {
    const rows = [...selected.rows].sort(
      (a, b) => Number(needsAttention(b)) - Number(needsAttention(a)),
    );
    return (
      <>
        <div className="flex min-h-12.75 items-center gap-1.5 border-b border-border px-1.5 py-2">
          <Button
            variant="ghost"
            size="icon-sm"
            className="shrink-0 rounded-sm"
            aria-label="Back to all sites"
            title="All sites"
            onClick={() => onSelect(null)}
          >
            <ArrowLeftIcon aria-hidden="true" />
          </Button>
          <div className="min-w-0">
            <span className="text-sm leading-tight font-semibold text-foreground">
              {selected.name}
            </span>
            <p className="text-xs text-muted-foreground">
              {selected.publicAddress}
            </p>
          </div>
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-border overflow-auto">
          {rows.map((row) => (
            <li
              key={row.id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 px-3.5 py-2.25"
            >
              <CategoryChip code={row.category.code} size="sm" />
              <span className="text-[13.5px] leading-tight wrap-anywhere text-foreground">
                {row.name}
              </span>
              <span className="flex items-center gap-1.5 font-mono text-[12.5px] font-medium whitespace-nowrap text-foreground">
                {needsAttention(row) && (
                  <TriangleAlertIcon
                    className="size-3 text-destructive"
                    aria-hidden="true"
                  />
                )}
                {formatQuantity(row.availableQuantity)} {row.unit}
              </span>
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <>
      <div className="flex min-h-12.75 items-center border-b border-border px-3">
        <span className={sectionLabel}>{plural(sites.length, "site")}</span>
      </div>
      <ul className="min-h-0 flex-1 divide-y divide-border overflow-auto">
        {sites.map((site) => (
          <li key={site.id}>
            <button
              type="button"
              onClick={() => onSelect(site.id)}
              className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 gap-y-0.5 px-3.5 py-2.75 text-left transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span className="leading-snug font-medium wrap-anywhere text-foreground">
                {site.name}
              </span>
              <small className="col-start-1 text-[12.5px] leading-snug text-muted-foreground">
                {site.publicAddress}
              </small>
              <span className="col-start-2 row-span-2 row-start-1 self-center text-right font-mono text-xs leading-normal font-medium whitespace-nowrap text-muted-foreground">
                {plural(site.rows.length, "line")}
                {site.attention > 0 && (
                  <em className="flex items-center justify-end gap-1 text-destructive not-italic">
                    <TriangleAlertIcon className="size-3" aria-hidden="true" />
                    {site.attention}
                  </em>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function SiteTooltip({ site }: { site: InventorySite | undefined }) {
  if (!site) return null;
  return (
    <>
      <b className="block font-semibold">{site.name}</b>
      <span className="block text-muted-foreground">{site.publicAddress}</span>
      <span className="block text-muted-foreground">
        {plural(site.rows.length, "stock line")}
        {site.attention > 0 && ` · ${site.attention} need attention`}
      </span>
    </>
  );
}
