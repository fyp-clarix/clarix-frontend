"use client";

import {
  MalaysiaMap,
  type MalaysiaMapHandle,
} from "@/components/display/malaysia-map";
import { FilterSortBar } from "@/components/table/filter-sort-bar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Category, InventoryItem } from "@/lib/api";
import { ArrowRightIcon, PlusIcon, TriangleAlertIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { StockOutput } from "../../../form-schemas";
import { useViewer } from "../../../hooks/use-viewer";
import {
  categorySlug,
  compareUrgency,
  matchesStatus,
  needsAttention,
  sitePins,
  stockSites,
  stockStatus,
  type StatusFilter,
} from "../../../lib/inventory-stock";
import { canEditInventory } from "../../../lib/permissions";
import {
  useCreateInventory,
  useInventory,
  useAddSite,
  useLocations,
  useSites,
  useStockCategories,
} from "../../../queries/inventory";
import { AddStockDialog } from "../dialogs/add-stock-dialog";
import { CategoryCard } from "./category-card";
import { SitePanel, SiteTooltip } from "../site-panel";
import { sectionLabel } from "../stock-parts";

const SORTS = [
  { value: "urgent", label: "Most urgent" },
  { value: "name", label: "Name" },
  { value: "items", label: "Most items" },
  { value: "recent", label: "Recently updated" },
];
const NO_FILTERS = { status: "all", type: "all", site: "all" };
const NO_ROWS: InventoryItem[] = [];
const NO_CATEGORIES: Category[] = [];
const latestUpdate = (rows: InventoryItem[]) =>
  rows.reduce((latest, r) => (r.updatedAt > latest ? r.updatedAt : latest), "");

/** Workspace → Inventory: where the stock is, and one card per category. */
export function InventoryView() {
  const { orgId } = useParams<{ orgId: string }>();
  const viewer = useViewer();
  const inventory = useInventory(orgId);
  const categoryQuery = useStockCategories();
  const locationQuery = useLocations();
  const siteQuery = useSites(orgId);
  const create = useCreateInventory(orgId);
  const categories = categoryQuery.data ?? NO_CATEGORIES;
  // Every place a row may sit at, for the map: the shared places and the organization's own sites.
  const locations = useMemo(
    () => [...(locationQuery.data ?? []), ...(siteQuery.data ?? [])],
    [locationQuery.data, siteQuery.data],
  );
  // Where new stock may go: its own sites, or the shared places while it has declared none.
  // Stock is added only at the organization's own sites; one without any adds a site from the Add stock window.
  const stockPlaces = siteQuery.data ?? [];
  const addSite = useAddSite(orgId);
  const isLoading =
    inventory.isLoading ||
    categoryQuery.isLoading ||
    locationQuery.isLoading ||
    siteQuery.isLoading;
  const isError =
    inventory.isError ||
    categoryQuery.isError ||
    locationQuery.isError ||
    siteQuery.isError;

  const [reviewTick, setReviewTick] = useState(0);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState("urgent");
  const [adding, setAdding] = useState(false);
  const mapRef = useRef<MalaysiaMapHandle>(null);

  const canEdit = Boolean(
    viewer.membership && canEditInventory(viewer.membership.role),
  );
  const siteId = filters.site === "all" ? null : filters.site;
  const allRows = inventory.data?.items ?? NO_ROWS;
  const sites = useMemo(() => stockSites(allRows), [allRows]);
  const pins = useMemo(() => sitePins(sites, locations), [sites, locations]);
  const selected = sites.find((site) => site.id === siteId) ?? null;
  const low = allRows.filter((r) => stockStatus(r) === "low").length;
  const out = allRows.filter((r) => stockStatus(r) === "out").length;

  const selectSite = (id: string | null) =>
    setFilters((current) => ({ ...current, site: id ?? "all" }));

  const query = search.trim().toLowerCase();
  const cards = categories
    .map((category: Category) => {
      const inCategory = allRows.filter(
        (r) =>
          r.category.id === category.id &&
          (!siteId || r.location.id === siteId),
      );
      return {
        category,
        rows: inCategory,
        attention: inCategory.filter(needsAttention).length,
      };
    })
    .filter(({ category, rows: inCategory }) => {
      if (filters.type !== "all" && category.supportedType !== filters.type)
        return false;
      if (
        filters.status !== "all" &&
        !inCategory.some((r) =>
          matchesStatus(r, filters.status as StatusFilter),
        )
      )
        return false;
      if (!query || category.name.toLowerCase().includes(query)) return true;
      return inCategory.some((r) =>
        `${r.name} ${r.unit} ${r.location.name}`.toLowerCase().includes(query),
      );
    })
    .sort((a, b) => {
      const byName = a.category.name.localeCompare(b.category.name);
      if (sort === "name") return byName;
      if (sort === "items") return b.rows.length - a.rows.length || byName;
      if (sort === "recent")
        return (
          latestUpdate(b.rows).localeCompare(latestUpdate(a.rows)) || byName
        );
      // Most urgent: anything needing attention first, then the rest, then empty categories.
      const worst = (rs: InventoryItem[]) => [...rs].sort(compareUrgency)[0];
      if (!a.rows.length || !b.rows.length)
        return b.rows.length - a.rows.length || byName;
      return (
        b.attention - a.attention ||
        compareUrgency(worst(a.rows), worst(b.rows)) ||
        byName
      );
    });

  // The list moves the map the same way a pin does; going back returns to the whole country.
  function pickFromList(id: string | null) {
    selectSite(id);
    if (id) mapRef.current?.focusPin(id);
    else mapRef.current?.showAll();
  }

  function retry() {
    for (const query of [inventory, categoryQuery, locationQuery, siteQuery])
      if (query.isError) void query.refetch();
  }

  // The dialog shows 400 field messages and the duplicate-row 409 itself.
  async function addStock(values: StockOutput, picture: File | null) {
    const { pictureSaved } = await create.mutateAsync({
      body: values,
      picture,
    });
    if (pictureSaved) toast.success("Stock added");
    else
      toast.warning(
        "Stock added, but its picture didn't upload. Open the item to add it again.",
      );
  }

  function clearFilters() {
    setSearch("");
    setFilters(NO_FILTERS);
  }

  if (isError) {
    return (
      <div className="grid justify-items-center gap-3 rounded-sm border border-border bg-card px-4 py-14 text-center">
        <p className="text-sm text-muted-foreground">
          Couldn&apos;t load inventory.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="rounded-sm"
          onClick={retry}
        >
          Retry
        </Button>
      </div>
    );
  }

  const parts = [
    low > 0 && `${low} running low`,
    out > 0 && `${out} out of stock`,
  ].filter(Boolean);

  return (
    <div className="grid gap-4.5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
          Inventory
        </h1>
        {canEdit && (
          <Button
            className="h-10 rounded-sm px-4"
            onClick={() => setAdding(true)}
          >
            <PlusIcon aria-hidden="true" />
            Add stock
          </Button>
        )}
      </div>

      {parts.length > 0 && (
        <button
          type="button"
          onClick={() => {
            // Filter to what needs attention, bring it into view and make each card pulse once.
            setFilters((current) => ({ ...current, status: "attention" }));
            setReviewTick((n) => n + 1);
            const reduce = window.matchMedia(
              "(prefers-reduced-motion: reduce)",
            ).matches;
            document.getElementById("inventory-categories")?.scrollIntoView({
              behavior: reduce ? "auto" : "smooth",
              block: "start",
            });
          }}
          className="flex w-full items-center gap-3 rounded-sm border border-destructive/55 bg-destructive/10 px-3.5 py-2.75 text-left transition-colors hover:bg-destructive/18 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <TriangleAlertIcon
            className="size-4.5 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <span className="font-medium text-foreground">
            {parts.join(" · ")}
          </span>
          <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-xs font-medium whitespace-nowrap text-muted-foreground">
            Review
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </span>
        </button>
      )}

      <section
        aria-label="Stock by site"
        className="grid overflow-hidden rounded-sm border border-border bg-card lg:grid-cols-[minmax(0,1.85fr)_minmax(16rem,1fr)]"
      >
        <div className="flex min-w-0 flex-col border-b border-border lg:border-r lg:border-b-0">
          <div className="flex min-h-12.75 items-center border-b border-border px-3">
            <span className={sectionLabel}>Where your stock is</span>
          </div>
          <MalaysiaMap
            className="h-80 sm:h-95 lg:h-110"
            handleRef={mapRef}
            pins={pins}
            selectedId={siteId}
            onSelect={selectSite}
            renderTooltip={(pin) => (
              <SiteTooltip site={sites.find((site) => site.id === pin.id)} />
            )}
          />
        </div>
        <div className="flex min-w-0 flex-col max-lg:max-h-80 lg:h-122.75">
          {isLoading ? (
            <div className="grid gap-3 p-3.5" aria-busy="true">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <SitePanel
              sites={sites}
              selected={selected}
              onSelect={pickFromList}
            />
          )}
        </div>
      </section>

      <section
        id="inventory-categories"
        aria-label="Categories"
        className="grid min-w-0 scroll-mt-24 gap-3"
      >
        <div className="flex items-baseline justify-between gap-2.5">
          <h2 className="font-heading text-2xl leading-none font-extrabold text-foreground uppercase">
            Categories
          </h2>
          <span
            className="font-mono text-xs text-muted-foreground"
            aria-live="polite"
          >
            {cards.length} of {categories.length} categories
          </span>
        </div>
        <FilterSortBar
          search={search}
          onSearch={setSearch}
          placeholder="Search category, item, site or unit"
          groups={[
            {
              key: "status",
              title: "Status",
              options: [
                { value: "all", label: "All" },
                { value: "attention", label: "Needs attention" },
                { value: "low", label: "Running low" },
                { value: "out", label: "Out of stock" },
              ],
            },
            {
              key: "type",
              title: "Type",
              options: [
                { value: "all", label: "All" },
                { value: "GOODS", label: "Goods" },
                { value: "SERVICE", label: "Services" },
              ],
            },
            {
              key: "site",
              title: "Site",
              options: [
                { value: "all", label: "All sites" },
                ...sites.map((s) => ({ value: s.id, label: s.name })),
              ],
            },
          ]}
          filters={filters}
          onFilter={(key, value) =>
            setFilters((current) => ({ ...current, [key]: value }))
          }
          onClear={() => setFilters(NO_FILTERS)}
          sorts={SORTS}
          sort={sort}
          onSort={setSort}
        />
        {isLoading ? (
          <div
            className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3"
            aria-busy="true"
          >
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-36 w-full" />
            ))}
          </div>
        ) : cards.length === 0 ? (
          <div className="grid justify-items-center gap-2.5 rounded-sm border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            <span>No categories match.</span>
            <Button
              variant="outline"
              size="sm"
              className="rounded-sm"
              onClick={clearFilters}
            >
              Clear filters
            </Button>
          </div>
        ) : (
          <div
            key={reviewTick}
            className={cn(
              "grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3",
              reviewTick > 0 &&
                "motion-safe:[&>*]:animate-[review-flash_1.8s_ease-out]",
            )}
          >
            {cards.map(({ category, rows: inCategory }) => (
              <CategoryCard
                key={category.id}
                category={category}
                rows={inCategory}
                href={`/organizations/${orgId}/workspace/inventory/${categorySlug(category.code)}`}
                emptyLabel={siteId ? "No stock at this site" : "No stock yet"}
              />
            ))}
          </div>
        )}
      </section>

      <AddStockDialog
        open={adding}
        categories={categories}
        locations={stockPlaces}
        onAddSite={addSite.mutateAsync}
        onClose={() => setAdding(false)}
        onSubmit={addStock}
      />
    </div>
  );
}
