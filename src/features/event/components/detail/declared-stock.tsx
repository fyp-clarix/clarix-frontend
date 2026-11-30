"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ItemImage } from "@/features/organization/components/inventory/item-image";
import type { EventDetail } from "@/lib/api";
import { formatQuantity, fromMilli, toMilli } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { XIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

type Contribution = EventDetail["participations"][number]["contributions"][number];
type Owner = EventDetail["participations"][number]["organization"];
export type StockLine = { contribution: Contribution; owner: Owner };

const label = "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";
const chip = "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Share of the declared stock already given to proposals or missions, as a whole percentage. */
function usedShare(c: Contribution) {
  const declared = toMilli(c.contributedQuantity);
  if (declared === BigInt(0)) return 0;
  return Number(((declared - toMilli(c.remainingQuantity)) * BigInt(100)) / declared);
}

/** Declared stock as a filterable card grid; each card opens its details. */
export function DeclaredStock({ stock }: { stock: StockLine[] }) {
  const [owner, setOwner] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [opened, setOpened] = useState<StockLine | null>(null);
  const owners = useMemo(() => [...new Map(stock.map((s) => [s.owner.id, s.owner.name])).entries()], [stock]);
  const categories = useMemo(() => [...new Map(stock.map((s) => [s.contribution.inventory.category.code, s.contribution.inventory.category.name])).entries()], [stock]);
  const shown = stock.filter((s) => (!owner || s.owner.id === owner) && (!category || s.contribution.inventory.category.code === category));

  if (stock.length === 0) {
    return <p className="rounded-sm border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">No stock declared yet. Organizations declare stock when they accept.</p>;
  }

  const filterChip = (on: boolean) => (on ? "border-foreground bg-foreground text-background" : "border-border bg-card text-foreground hover:border-foreground/40");
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter declared stock">
        <button type="button" aria-pressed={!owner && !category} onClick={() => (setOwner(null), setCategory(null))} className={cn(chip, filterChip(!owner && !category))}>
          All
        </button>
        {owners.length > 1 &&
          owners.map(([id, name]) => (
            <button key={id} type="button" aria-pressed={owner === id} onClick={() => setOwner(owner === id ? null : id)} className={cn(chip, filterChip(owner === id))}>
              {name}
            </button>
          ))}
        {categories.length > 1 && <span className="mx-1 h-5 w-px self-center bg-border" aria-hidden="true" />}
        {categories.length > 1 &&
          categories.map(([code, name]) => (
            <button key={code} type="button" aria-pressed={category === code} onClick={() => setCategory(category === code ? null : code)} className={cn(chip, filterChip(category === code))}>
              {name}
            </button>
          ))}
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3">
        {shown.map((line) => {
          const { contribution: c, owner: org } = line;
          return (
            <li key={c.id} className="grid">
              <button
                type="button"
                onClick={() => setOpened(line)}
                aria-haspopup="dialog"
                className="grid content-start gap-2.5 rounded-sm border border-border bg-card p-3.5 text-left transition-[border-color,transform] hover:-translate-y-0.5 hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <ItemImage url={c.inventory.imageUrl} categoryCode={c.inventory.category.code} name={c.inventory.name} size="md" />
                  <span className="grid min-w-0">
                    <span className="truncate text-sm font-semibold text-foreground">{c.inventory.name}</span>
                    <span className="truncate text-xs text-muted-foreground">{org.name}</span>
                  </span>
                </span>
                {/* Given away in green, still free in dark: the dark part is what the lead can still allocate. */}
                <span className="flex h-1.5 overflow-hidden rounded-full bg-foreground/85" aria-hidden="true">
                  <span className="block h-full bg-chart-2" style={{ width: `${usedShare(c)}%` }} />
                </span>
                <span className="flex justify-between gap-2 font-mono text-xs tabular-nums">
                  <span>
                    {formatQuantity(c.contributedQuantity)} {c.inventory.unit}
                  </span>
                  <span className="font-semibold text-foreground">{formatQuantity(c.remainingQuantity)} free</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <Dialog open={opened !== null} onOpenChange={(open) => !open && setOpened(null)}>
        <DialogContent showCloseButton={false} className="z-70 max-h-[calc(100dvh-3rem)] gap-5 overflow-y-auto rounded-md p-6 sm:max-w-2xl sm:p-7">
          {opened && <StockDetail line={opened} onClose={() => setOpened(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StockDetail({ line: { contribution: c, owner }, onClose }: { line: StockLine; onClose: () => void }) {
  const used = usedShare(c);
  const assigned = fromMilli(toMilli(c.contributedQuantity) - toMilli(c.remainingQuantity));
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-4">
          <ItemImage url={c.inventory.imageUrl} categoryCode={c.inventory.category.code} name={c.inventory.name} size="xl" className="rounded-md" />
          <div className="grid min-w-0 gap-1">
            <span className={label}>{c.inventory.category.name} · declared by</span>
            <DialogTitle className="font-heading text-3xl leading-none font-extrabold text-foreground uppercase">{c.inventory.name}</DialogTitle>
            <span className="text-sm text-muted-foreground">
              {owner.name} · {c.inventory.location.name}
            </span>
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full border border-border hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring">
          <XIcon className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="grid gap-2">
        <span className="flex h-5 overflow-hidden rounded-[4px] bg-foreground/85" role="img" aria-label={`${used}% given to proposals or missions`}>
          <span className="h-full bg-chart-2 motion-safe:animate-[grow_800ms_ease-out]" style={{ width: `${used}%` }} />
        </span>
        <span className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px] bg-chart-2" aria-hidden="true" />
            {formatQuantity(assigned)} given to proposals or missions
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px] bg-foreground/85" aria-hidden="true" />
            {formatQuantity(c.remainingQuantity)} still free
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
            <EntityAvatar url={owner.logoUrl} id={owner.id} name={owner.name} size={22} kind="organization" />
            {owner.name}
          </dd>
        </div>
        <div className="grid gap-0.5">
          <dt className={label}>Site</dt>
          <dd>{c.inventory.location.name}</dd>
        </div>
      </dl>
      <Link href={`/organizations/${owner.id}`} className={cn(buttonVariants({ variant: "outline" }), "h-10 justify-self-end rounded-sm px-4")}>
        Open the owner&apos;s profile
      </Link>
    </>
  );
}
