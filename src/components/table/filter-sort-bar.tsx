"use client";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ArrowUpDownIcon, ListFilterIcon, SearchIcon } from "lucide-react";

export type FilterOption = { value: string; label: string };
export type FilterGroup = { key: string; title: string; options: FilterOption[] };

type FilterSortBarProps = {
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  groups: FilterGroup[];
  /** The chosen value per group key; "all" means the group isn't filtering. */
  filters: Record<string, string>;
  onFilter: (key: string, value: string) => void;
  onClear: () => void;
  sorts: FilterOption[];
  sort: string;
  onSort: (value: string) => void;
};

const iconButton =
  "relative grid size-10 shrink-0 place-items-center rounded-sm border border-border bg-card text-muted-foreground transition-colors hover:text-foreground aria-expanded:border-foreground aria-expanded:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** A search box with one Filter panel and one Sort menu, so a list needs only a single row of controls. */
export function FilterSortBar({ search, onSearch, placeholder, groups, filters, onFilter, onClear, sorts, sort, onSort }: FilterSortBarProps) {
  const active = groups.filter((group) => filters[group.key] !== "all").length;

  return (
    <div className="flex items-center gap-2">
      <div className="relative min-w-0 flex-1">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="h-10 rounded-sm pl-9" />
      </div>

      <Popover>
        <PopoverTrigger className={iconButton} aria-label={active ? `Filter, ${active} active` : "Filter"} title="Filter">
          <ListFilterIcon className="size-4" aria-hidden="true" />
          {active > 0 && (
            <span className="absolute -top-1.5 -right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold text-primary-foreground" aria-hidden="true">
              {active}
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[min(20rem,calc(100vw-2rem))] gap-3.5 rounded-sm p-3">
          {groups.map((group) => (
            <div key={group.key} className="grid gap-1.5">
              <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">{group.title}</span>
              <div className="flex flex-wrap gap-1.5">
                {group.options.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={filters[group.key] === option.value}
                    onClick={() => onFilter(group.key, option.value)}
                    className="min-h-7.5 rounded-sm border border-border px-2.5 py-1 text-left text-[13px] leading-tight text-muted-foreground transition-colors hover:text-foreground aria-pressed:border-foreground aria-pressed:bg-secondary aria-pressed:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="flex justify-end">
            <Button variant="outline" size="sm" className="rounded-sm" disabled={active === 0} onClick={onClear}>
              Clear all
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <DropdownMenu>
        <DropdownMenuTrigger className={iconButton} aria-label="Sort" title="Sort">
          <ArrowUpDownIcon className="size-4" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="w-52">
          <DropdownMenuRadioGroup value={sort} onValueChange={onSort}>
            {sorts.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                {option.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
