"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ItemImage } from "@/features/organization/components/inventory/item-image";
import type { EventDetail } from "@/lib/api";
import { formatQuantity, fromMilli, plural, toMilli } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { ArrowLeftIcon, ChevronRightIcon, XIcon } from "lucide-react";
import { Pager } from "@/components/table/pager";
import {
  CategoryChip,
  categoryColor,
} from "@/components/display/category-chip";
import Link from "next/link";
import { useMemo, useState } from "react";

type Contribution =
  EventDetail["participations"][number]["contributions"][number];
type Owner = EventDetail["participations"][number]["organization"];
export type StockLine = { contribution: Contribution; owner: Owner };

const label =
  "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";
const chip =
  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Share of the declared stock already given to proposals or missions, as a whole percentage. */
function usedShare(c: Contribution) {
  const declared = toMilli(c.contributedQuantity);
  if (declared === BigInt(0)) return 0;
  return Number(
    ((declared - toMilli(c.remainingQuantity)) * BigInt(100)) / declared,
  );
}

const PAGE_SIZE = 8;

/**
 * How much declared stock is left (2026-12-14): filled in the category's colour for what is still free, emptying as
 * proposals and missions take stock. An untouched line reads full and a used-up one empty.
 */
function StockBar({
  used,
  code,
  height,
  label,
}: {
  used: number;
  code: string;
  height: string;
  label?: string;
}) {
  return (
    <span
      className={cn("flex overflow-hidden rounded-full bg-muted", height)}
      style={categoryColor(code)}
      {...(label
        ? { role: "img", "aria-label": label }
        : { "aria-hidden": true })}
    >
      <span
        className="block h-full rounded-full bg-(--c) motion-safe:animate-[grow_800ms_ease-out]"
        // A sliver shows that some is left even when it rounds to 0%.
        style={{ width: `${used < 100 ? Math.max(100 - used, 2) : 0}%` }}
      />
    </span>
  );
}

type CategoryGroup = { code: string; name: string; lines: StockLine[] };

/** Declared and still-free totals per unit: kinds of different units are never added together. */
function totalsByUnit(lines: StockLine[]) {
  const byUnit = new Map<string, { declared: bigint; free: bigint }>();
  for (const { contribution: c } of lines) {
    const t = byUnit.get(c.inventory.unit) ?? {
      declared: BigInt(0),
      free: BigInt(0),
    };
    t.declared += toMilli(c.contributedQuantity);
    t.free += toMilli(c.remainingQuantity);
    byUnit.set(c.inventory.unit, t);
  }
  return [...byUnit.entries()].map(([unit, t]) => ({
    unit,
    declared: fromMilli(t.declared),
    free: fromMilli(t.free),
    used:
      t.declared === BigInt(0)
        ? 0
        : Number(((t.declared - t.free) * BigInt(100)) / t.declared),
  }));
}

/**
 * Declared stock grouped by category: one tile per category with its totals (per unit), how much is still free and
 * who declared it. A tile opens the category's stock in a window, grouped by organization and paged; a line there
 * opens its details in the same window.
 */
export function DeclaredStock({ stock }: { stock: StockLine[] }) {
  const [openCode, setOpenCode] = useState<string | null>(null);
  const groups = useMemo<CategoryGroup[]>(() => {
    const map = new Map<string, CategoryGroup>();
    for (const line of stock) {
      const cat = line.contribution.inventory.category;
      const g = map.get(cat.code) ?? {
        code: cat.code,
        name: cat.name,
        lines: [],
      };
      g.lines.push(line);
      map.set(cat.code, g);
    }
    return [...map.values()].sort(
      (x, y) => y.lines.length - x.lines.length || x.name.localeCompare(y.name),
    );
  }, [stock]);
  const opened = groups.find((g) => g.code === openCode) ?? null;

  if (stock.length === 0) {
    return (
      <p className="rounded-sm border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
        No stock declared yet. Organizations declare stock when they accept.
      </p>
    );
  }

  return (
    <div className="grid gap-3">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-3">
        {groups.map((g) => {
          const owners = new Set(g.lines.map((l) => l.owner.id)).size;
          const totals = totalsByUnit(g.lines);
          return (
            <li key={g.code} className="grid" style={categoryColor(g.code)}>
              <button
                type="button"
                onClick={() => setOpenCode(g.code)}
                aria-haspopup="dialog"
                className="grid content-start gap-3 rounded-sm border border-border bg-card p-4 text-left transition-[border-color,transform] hover:-translate-y-0.5 hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <span className="flex items-center gap-3">
                  <CategoryChip code={g.code} />
                  <span className="grid min-w-0 flex-1">
                    <span className="truncate font-semibold text-foreground">
                      {g.name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {plural(g.lines.length, "line")} ·{" "}
                      {plural(owners, "organization")}
                    </span>
                  </span>
                  <ChevronRightIcon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </span>
                {totals.map((t) => (
                  <span key={t.unit} className="grid gap-1.5">
                    {/* 2026-12-14: the filled part is what is still free; it empties as stock is given out. */}
                    <span className="flex items-baseline justify-between gap-2 font-mono text-xs tabular-nums">
                      <span>
                        <span className="text-sm font-semibold text-foreground">
                          {formatQuantity(t.free)}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          of {formatQuantity(t.declared)} {t.unit} free
                        </span>
                      </span>
                      <span className="text-muted-foreground">
                        {100 - t.used}% left
                      </span>
                    </span>
                    <StockBar used={t.used} code={g.code} height="h-1.5" />
                  </span>
                ))}
              </button>
            </li>
          );
        })}
      </ul>

      <Dialog
        open={opened !== null}
        onOpenChange={(open) => !open && setOpenCode(null)}
      >
        <DialogContent
          showCloseButton={false}
          className="max-h-[calc(100dvh-3rem)] gap-5 overflow-y-auto rounded-md p-6 sm:max-w-2xl sm:p-7"
        >
          {opened && (
            <CategoryWindow
              key={opened.code}
              group={opened}
              onClose={() => setOpenCode(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** One category's declared stock: filter by organization, grouped by organization, paged; a line opens its details. */
function CategoryWindow({
  group,
  onClose,
}: {
  group: CategoryGroup;
  onClose: () => void;
}) {
  const [owner, setOwner] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [line, setLine] = useState<StockLine | null>(null);
  const owners = [
    ...new Map(group.lines.map((l) => [l.owner.id, l.owner])).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));
  // Grouped by organization, so a page keeps each organization's lines together.
  const lines = group.lines
    .filter((l) => !owner || l.owner.id === owner)
    .sort(
      (a, b) =>
        a.owner.name.localeCompare(b.owner.name) ||
        a.contribution.inventory.name.localeCompare(
          b.contribution.inventory.name,
        ),
    );
  const pageLines = lines.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const sections = [
    ...new Map(
      pageLines.map((l) => [
        l.owner.id,
        {
          owner: l.owner,
          lines: pageLines.filter((x) => x.owner.id === l.owner.id),
        },
      ]),
    ).values(),
  ];

  if (line) {
    return (
      <>
        <button
          type="button"
          onClick={() => setLine(null)}
          className="-mb-2 inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" aria-hidden="true" />
          {group.name}
        </button>
        <StockDetail line={line} onClose={onClose} />
      </>
    );
  }

  const filterChip = (on: boolean) =>
    on
      ? "border-foreground bg-foreground text-background"
      : "border-border bg-card text-foreground hover:border-foreground/40";
  return (
    <>
      <div
        className="flex items-start justify-between gap-3"
        style={categoryColor(group.code)}
      >
        <div className="flex min-w-0 items-center gap-3">
          <CategoryChip code={group.code} size="lg" />
          <div className="grid min-w-0 gap-1">
            <span className={label}>Declared stock</span>
            <DialogTitle className="font-heading text-3xl leading-none font-extrabold text-foreground uppercase">
              {group.name}
            </DialogTitle>
            <span className="text-sm text-muted-foreground">
              {totalsByUnit(group.lines)
                .map(
                  (t) =>
                    `${formatQuantity(t.free)} of ${formatQuantity(t.declared)} ${t.unit} free`,
                )
                .join(" · ")}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid size-9 shrink-0 place-items-center rounded-full border border-border hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
        >
          <XIcon className="size-4" aria-hidden="true" />
        </button>
      </div>

      {owners.length > 1 && (
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Filter by organization"
        >
          <button
            type="button"
            aria-pressed={!owner}
            onClick={() => (setOwner(null), setPage(1))}
            className={cn(chip, filterChip(!owner))}
          >
            All
          </button>
          {owners.map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={owner === o.id}
              onClick={() => (
                setOwner(owner === o.id ? null : o.id),
                setPage(1)
              )}
              className={cn(chip, "pl-1", filterChip(owner === o.id))}
            >
              <EntityAvatar
                url={o.logoUrl}
                id={o.id}
                name={o.name}
                size={22}
                kind="organization"
                className="rounded-full"
              />
              {o.name}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4">
        {sections.map(({ owner: org, lines: own }) => (
          <section key={org.id} className="grid gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <EntityAvatar
                url={org.logoUrl}
                id={org.id}
                name={org.name}
                size={20}
                kind="organization"
              />
              {org.name}
            </h3>
            <ul className="divide-y divide-border rounded-sm border border-border">
              {own.map((l) => {
                const c = l.contribution;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setLine(l)}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
                    >
                      <ItemImage
                        url={c.inventory.imageUrl}
                        categoryCode={c.inventory.category.code}
                        name={c.inventory.name}
                        size="md"
                      />
                      <span className="grid min-w-0 flex-1 gap-1">
                        <span className="truncate text-sm font-medium">
                          {c.inventory.name}
                        </span>
                        <StockBar
                          used={usedShare(c)}
                          code={group.code}
                          height="h-1"
                        />
                        <span className="truncate text-xs text-muted-foreground">
                          {c.inventory.location.name}
                        </span>
                      </span>
                      <span className="grid shrink-0 justify-items-end font-mono text-xs tabular-nums">
                        <span className="font-semibold text-foreground">
                          {formatQuantity(c.remainingQuantity)} free
                        </span>
                        <span className="text-muted-foreground">
                          of {formatQuantity(c.contributedQuantity)}{" "}
                          {c.inventory.unit}
                        </span>
                      </span>
                      <ChevronRightIcon
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <Pager
        page={page}
        pageSize={PAGE_SIZE}
        total={lines.length}
        onPage={setPage}
      />
    </>
  );
}

function StockDetail({
  line: { contribution: c, owner },
  onClose,
}: {
  line: StockLine;
  onClose: () => void;
}) {
  const used = usedShare(c);
  const assigned = fromMilli(
    toMilli(c.contributedQuantity) - toMilli(c.remainingQuantity),
  );
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-4">
          <ItemImage
            url={c.inventory.imageUrl}
            categoryCode={c.inventory.category.code}
            name={c.inventory.name}
            size="xl"
            className="rounded-md"
          />
          <div className="grid min-w-0 gap-1">
            <span className={label}>
              {c.inventory.category.name} · declared by
            </span>
            <DialogTitle className="font-heading text-3xl leading-none font-extrabold text-foreground uppercase">
              {c.inventory.name}
            </DialogTitle>
            <span className="text-sm text-muted-foreground">
              {owner.name} · {c.inventory.location.name}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid size-9 shrink-0 place-items-center rounded-full border border-border hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
        >
          <XIcon className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="grid gap-2">
        <StockBar
          used={used}
          code={c.inventory.category.code}
          height="h-3"
          label={`${100 - used}% still free`}
        />
        <span className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-[2px] bg-(--c)"
              style={categoryColor(c.inventory.category.code)}
              aria-hidden="true"
            />
            {formatQuantity(c.remainingQuantity)} still free
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-[2px] border border-border bg-muted"
              aria-hidden="true"
            />
            {formatQuantity(assigned)} given to proposals or missions
          </span>
          <span className="ml-auto font-mono text-foreground">
            {formatQuantity(c.contributedQuantity)} {c.inventory.unit} declared
          </span>
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-4 border-t border-border pt-4 text-sm">
        <div className="grid gap-0.5">
          <dt className={label}>Owner</dt>
          <dd className="flex items-center gap-2">
            <EntityAvatar
              url={owner.logoUrl}
              id={owner.id}
              name={owner.name}
              size={22}
              kind="organization"
            />
            {owner.name}
          </dd>
        </div>
        <div className="grid gap-0.5">
          <dt className={label}>Site</dt>
          <dd>{c.inventory.location.name}</dd>
        </div>
      </dl>
      <Link
        href={`/organizations/${owner.id}`}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "h-10 justify-self-end rounded-sm px-4",
        )}
      >
        Open the owner&apos;s profile
      </Link>
    </>
  );
}
