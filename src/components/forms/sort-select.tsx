"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type SortOption<T extends string> = { value: T; label: string };

/** The one sort control: a small shadcn Select showing the chosen order. Used by every sortable list. */
export function SortSelect<T extends string>({
  options,
  value,
  onChange,
  label = "Sort",
  className,
}: {
  options: readonly SortOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Read out by screen readers, as "Sort requests". */
  label?: string;
  className?: string;
}) {
  return (
    <Select items={[...options]} value={value} onValueChange={(next) => next && onChange(next as T)}>
      <SelectTrigger size="sm" aria-label={label} className={cn("w-44 shrink-0 rounded-sm", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
