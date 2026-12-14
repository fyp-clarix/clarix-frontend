"use client";

import { MalaysiaMap } from "@/components/display/malaysia-map";
import { BackLink } from "@/components/layout/back-link";
import { FilterSortBar } from "@/components/table/filter-sort-bar";
import { ImageUploadDialog } from "@/components/forms/image-upload-dialog";
import { Pager } from "@/components/table/pager";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Category, InventoryItem } from "@/lib/api";
import { cn } from "@/lib/utils";
import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import type { StockOutput } from "../../../form-schemas";
import { useViewer } from "../../../hooks/use-viewer";
import {
  categorySlug,
  compareQuantity,
  compareUrgency,
  matchesStatus,
  needsAttention,
  plural,
  sitePins,
  stockBreakdown,
  stockSites,
  type StatusFilter,
} from "../../../lib/inventory-stock";
import { canEditInventory } from "../../../lib/permissions";
import {
  useCreateInventory,
  useInventory,
  useItemImageChange,
  useAddSite,
  useLocations,
  useSites,
  useStockCategories,
  useUpdateInventory,
} from "../../../queries/inventory";
import { ItemImage } from "../item-image";
import { AddStockDialog } from "../dialogs/add-stock-dialog";
import { EditQuantityDialog } from "../dialogs/edit-quantity-dialog";
import { ItemCard } from "./item-card";
import { SiteTooltip } from "../site-panel";
import { SetAlertDialog } from "../dialogs/set-alert-dialog";
import { ItemModal } from "./item-modal";
import { StockBars } from "./stock-bars";
import { StockTanks } from "./stock-tanks";
import { CategoryChip, categoryColor, sectionLabel } from "../stock-parts";

const PAGE_SIZE = 12;
const SORTS = [
  { value: "urgent", label: "Most urgent" },
  { value: "name", label: "Name" },
  { value: "high", label: "Quantity, high to low" },
  { value: "low", label: "Quantity, low to high" },
  { value: "recent", label: "Recently updated" },
];
const NO_FILTERS = { status: "all", site: "all", unit: "all" };
const sectionBar = "flex min-h-12.75 items-center border-b border-border px-3";

/** Workspace → Inventory → one category. Finds the category in the URL. */
export function InventoryCategoryView() {
  const { categoryCode, orgId } = useParams<{
    categoryCode: string;
    orgId: string;
  }>();
  const categories = useStockCategories();
  const category = categories.data?.find(
    (c) => categorySlug(c.code) === categoryCode,
  );
  const backHref = `/organizations/${orgId}/workspace/inventory`;

  if (categories.isLoading) {
    return (
      <div className="grid gap-4.5" aria-busy="true">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-22 w-full" />
        <Skeleton className="h-95 w-full" />
      </div>
    );
  }

  if (categories.isError) {
    return (
      <div className="grid justify-items-center gap-3 rounded-sm border border-border bg-card px-4 py-14 text-center">
        <p className="text-sm text-muted-foreground">
          Couldn&apos;t load this category.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="rounded-sm"
          onClick={() => categories.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  if (!category) {
    return (
      <div className="grid max-w-md gap-3 pt-10">
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">
          Category not found
        </h1>
        <Link
          href={backHref}
          className="text-sm text-foreground underline underline-offset-4"
        >
          Back to inventory
        </Link>
      </div>
    );
  }
  // Keyed so moving between categories starts with clean filters.
  return (
    <CategoryBody
      key={category.id}
      category={category}
      categories={categories.data ?? []}
      orgId={orgId}
      backHref={backHref}
    />
  );
}

type CategoryBodyProps = {
  category: Category;
  categories: Category[];
  orgId: string;
  backHref: string;
};

function CategoryBody({
  category,
  categories,
  orgId,
  backHref,
}: CategoryBodyProps) {
  const viewer = useViewer();
  const inventory = useInventory(orgId);
  const locationQuery = useLocations();
  const create = useCreateInventory(orgId);
  const update = useUpdateInventory(orgId);
  const rows = inventory.data?.items;
  const siteQuery = useSites(orgId);
  // Every place a row may sit at, for the map; new stock goes to the organization's own sites, or the shared places
  // while it has declared none.
  const locations = useMemo(
    () => [...(locationQuery.data ?? []), ...(siteQuery.data ?? [])],
    [locationQuery.data, siteQuery.data],
  );
  // Stock is added only at the organization's own sites; one without any adds a site from the Add stock window.
  const stockPlaces = siteQuery.data ?? [];
  const addSite = useAddSite(orgId);
  const isLoading =
    inventory.isLoading || locationQuery.isLoading || siteQuery.isLoading;
  const isError =
    inventory.isError || locationQuery.isError || siteQuery.isError;
  const [opened, setOpened] = useState<InventoryItem | null>(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState("urgent");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [alerting, setAlerting] = useState<InventoryItem | null>(null);
  const [picturing, setPicturing] = useState<InventoryItem | null>(null);
  const picture = useItemImageChange(orgId);

  const canEdit = Boolean(
    viewer.membership && canEditInventory(viewer.membership.role),
  );
  const inCategory = useMemo(
    () => (rows ?? []).filter((r) => r.category.id === category.id),
    [rows, category.id],
  );
  const sites = useMemo(() => stockSites(inCategory), [inCategory]);
  const pins = useMemo(() => sitePins(sites, locations), [sites, locations]);
  const siteId = filters.site === "all" ? null : filters.site;
  const attention = inCategory.filter(needsAttention).length;

  function retry() {
    for (const query of [inventory, locationQuery, siteQuery])
      if (query.isError) void query.refetch();
  }

  // Each dialog shows its own 400s and 409s; these only report success.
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

  async function updateQuantity(row: InventoryItem, availableQuantity: string) {
    await update.mutateAsync({ row, body: { availableQuantity } });
    toast.success("Quantity updated");
  }

  async function setThreshold(
    row: InventoryItem,
    lowStockThreshold: string | null,
  ) {
    await update.mutateAsync({ row, body: { lowStockThreshold } });
    toast.success(
      lowStockThreshold === null ? "Alert level cleared" : "Alert level saved",
    );
  }

  function changeFilter(key: string, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }

  const query = search.trim().toLowerCase();
  const visible = inCategory
    .filter(
      (r) =>
        matchesStatus(r, filters.status as StatusFilter) &&
        (!siteId || r.location.id === siteId) &&
        (filters.unit === "all" || r.unit === filters.unit),
    )
    .filter(
      (r) =>
        !query ||
        `${r.name} ${r.unit} ${r.location.name}`.toLowerCase().includes(query),
    )
    .sort((a, b) => {
      const byName = `${a.name}${a.location.name}`.localeCompare(
        `${b.name}${b.location.name}`,
      );
      if (sort === "name") return byName;
      if (sort === "high") return compareQuantity(b, a) || byName;
      if (sort === "low") return compareQuantity(a, b) || byName;
      if (sort === "recent") return b.updatedAt.localeCompare(a.updatedAt);
      return compareUrgency(a, b) || byName;
    });
  const lastPage = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, lastPage);
  const shown = visible.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  if (isError) {
    return (
      <div className="grid justify-items-center gap-3 rounded-sm border border-border bg-card px-4 py-14 text-center">
        <p className="text-sm text-muted-foreground">
          Couldn&apos;t load this category.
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

  const summary = [
    { label: "Items", value: String(inCategory.length), bad: false },
    { label: "Sites", value: String(sites.length), bad: false },
    { label: "Need attention", value: String(attention), bad: attention > 0 },
  ];

  return (
    <div className="grid gap-4.5" style={categoryColor(category.code)}>
      <BackLink
        fallback={backHref}
        label="Inventory"
        className="-ml-0.5 justify-self-start"
      />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <CategoryChip code={category.code} size="lg" />
          <div className="min-w-0">
            <h1 className="font-heading text-[clamp(2.4rem,5vw,3.4rem)] leading-[0.95] font-extrabold text-balance text-foreground uppercase">
              {category.name}
            </h1>
            <p className="mt-1 font-mono text-[13px] text-muted-foreground">
              {category.supportedType === "SERVICE" ? "Service" : "Goods"} ·{" "}
              {plural(inCategory.length, "item")} ·{" "}
              {plural(sites.length, "site")}
            </p>
          </div>
        </div>
        {canEdit && (
          <Button
            className="h-10 rounded-sm px-4"
            onClick={() => setAdding(true)}
          >
            <PlusIcon aria-hidden="true" />
            Add item
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-4.5" aria-busy="true">
          <Skeleton className="h-22 w-full" />
          <Skeleton className="h-95 w-full" />
        </div>
      ) : (
        <>
          <section
            aria-label="Summary"
            className="flex flex-wrap overflow-hidden rounded-sm border border-border bg-card"
          >
            {summary.map(({ label, value, bad }) => (
              <div
                key={label}
                className="-ml-px grid flex-[1_1_8.75rem] content-start gap-1.5 border-l border-border px-4 py-3.5"
              >
                <span className={sectionLabel}>{label}</span>
                <span
                  className={cn(
                    "font-mono text-2xl leading-tight font-medium tabular-nums",
                    bad ? "text-destructive" : "text-foreground",
                  )}
                >
                  {value}
                </span>
              </div>
            ))}
          </section>

          <section
            aria-label="Distribution"
            className="grid overflow-hidden rounded-sm border border-border bg-card lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
          >
            <div className="flex min-w-0 flex-col border-b border-border lg:border-r lg:border-b-0">
              <div className={sectionBar}>
                <span className={sectionLabel}>Distribution</span>
              </div>
              <MalaysiaMap
                className="h-80 sm:h-95"
                fitToPins
                pins={pins}
                selectedId={siteId}
                onSelect={(id) => changeFilter("site", id ?? "all")}
                renderTooltip={(pin) => (
                  <SiteTooltip
                    site={sites.find((site) => site.id === pin.id)}
                  />
                )}
              />
            </div>
            <div className="min-w-0">
              <div className={sectionBar}>
                <span className={sectionLabel}>By site</span>
              </div>
              <div className="grid content-start gap-4.5 overflow-auto p-3.5 lg:max-h-95">
                {inCategory.length ? (
                  <StockBarsBySite
                    rows={inCategory}
                    siteId={siteId}
                    onSelect={(key) =>
                      changeFilter("site", siteId === key ? "all" : key)
                    }
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">No stock yet.</p>
                )}
              </div>
            </div>
          </section>

          <section
            aria-label="Stock level"
            className="overflow-hidden rounded-sm border border-border bg-card"
          >
            <div
              className={cn(
                sectionBar,
                "flex-wrap justify-between gap-x-4 gap-y-1",
              )}
            >
              <span className={sectionLabel}>
                Stock level · the dashed line is the alert level
              </span>
              <span className="flex gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span
                    className="size-2.5 rounded-[2px] bg-chart-2"
                    aria-hidden="true"
                  />
                  Healthy
                </span>
                <span className="flex items-center gap-1.5">
                  <span
                    className="size-2.5 rounded-[2px] bg-[#b07a2a]"
                    aria-hidden="true"
                  />
                  Low
                </span>
                <span className="flex items-center gap-1.5">
                  <span
                    className="size-2.5 rounded-[2px] bg-destructive"
                    aria-hidden="true"
                  />
                  Out
                </span>
              </span>
            </div>
            <div className="p-3.5">
              {inCategory.length ? (
                <StockTanks rows={inCategory} onOpen={setOpened} />
              ) : (
                <p className="text-sm text-muted-foreground">No stock yet.</p>
              )}
            </div>
          </section>
        </>
      )}

      <section aria-label="Items" className="grid min-w-0 gap-3">
        <div className="flex items-baseline justify-between gap-2.5">
          <h2 className="font-heading text-2xl leading-none font-extrabold text-foreground uppercase">
            Items
          </h2>
          <span
            className="font-mono text-xs text-muted-foreground"
            aria-live="polite"
          >
            {visible.length} of {inCategory.length} items
          </span>
        </div>
        <FilterSortBar
          search={search}
          onSearch={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search item, site or unit"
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
              key: "site",
              title: "Site",
              options: [
                { value: "all", label: "All sites" },
                ...sites.map((s) => ({ value: s.id, label: s.name })),
              ],
            },
            {
              key: "unit",
              title: "Unit",
              options: [
                { value: "all", label: "All units" },
                ...category.allowedUnits.map((u) => ({ value: u, label: u })),
              ],
            },
          ]}
          filters={filters}
          onFilter={changeFilter}
          onClear={() => {
            setFilters(NO_FILTERS);
            setPage(1);
          }}
          sorts={SORTS}
          sort={sort}
          onSort={(value) => {
            setSort(value);
            setPage(1);
          }}
        />
        {isLoading ? (
          <div
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
            aria-busy="true"
          >
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-36 w-full" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="grid justify-items-center gap-2.5 rounded-sm border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            <span>
              {inCategory.length
                ? "No items match."
                : "No stock in this category yet."}
            </span>
            {inCategory.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-sm"
                onClick={() => {
                  setSearch("");
                  setFilters(NO_FILTERS);
                  setPage(1);
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {shown.map((row) => (
              <ItemCard
                key={row.id}
                row={row}
                rows={inCategory}
                onOpen={setOpened}
              />
            ))}
          </div>
        )}
        <Pager
          page={currentPage}
          pageSize={PAGE_SIZE}
          total={visible.length}
          onPage={setPage}
        />
      </section>

      <AddStockDialog
        open={adding}
        categories={categories}
        locations={stockPlaces}
        onAddSite={addSite.mutateAsync}
        presetCategoryId={category.id}
        onClose={() => setAdding(false)}
        onSubmit={addStock}
      />
      <EditQuantityDialog
        row={editing}
        onClose={() => setEditing(null)}
        onSubmit={updateQuantity}
        onReload={() => {
          void inventory.refetch();
          setEditing(null);
        }}
      />
      <ItemModal
        row={opened && (inCategory.find((r) => r.id === opened.id) ?? opened)}
        canEdit={canEdit}
        onClose={() => setOpened(null)}
        onEdit={setEditing}
        onSetAlert={setAlerting}
        onPicture={setPicturing}
      />
      <SetAlertDialog
        row={alerting}
        onClose={() => setAlerting(null)}
        onSubmit={setThreshold}
      />
      <ImageUploadDialog
        open={picturing !== null}

        onClose={() => setPicturing(null)}
        title={picturing ? `Picture of ${picturing.name}` : "Item picture"}
        description="An approximate photo is enough: it helps people recognise the item. JPEG, PNG or WebP up to 5 MB."
        frame="square"
        currentUrl={picturing?.imageUrl ?? null}
        placeholder={
          picturing && (
            <ItemImage
              categoryCode={picturing.category.code}
              name={picturing.name}
              size="lg"
            />
          )
        }
        onUpload={async (file) => {
          if (picturing)
            await picture.upload.mutateAsync({ row: picturing, file });
        }}
        onRemove={async () => {
          if (picturing) await picture.remove.mutateAsync(picturing);
        }}
      />
    </div>
  );
}

function StockBarsBySite({
  rows,
  siteId,
  onSelect,
}: {
  rows: InventoryItem[];
  siteId: string | null;
  onSelect: (key: string) => void;
}) {
  return (
    <StockBars
      groups={stockBreakdown(
        rows,
        (r) => r.location.id,
        (r) => r.location.name,
      )}
      selectedKey={siteId ?? undefined}
      onSelect={onSelect}
    />
  );
}
