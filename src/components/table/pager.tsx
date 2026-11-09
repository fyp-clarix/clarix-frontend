"use client";

import { Button } from "@/components/ui/button";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

type PagerProps = {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
};

const number = new Intl.NumberFormat("en-MY");

/** "1–20 of 128" with previous and next buttons. Renders nothing for an empty list. */
export function Pager({ page, pageSize, total, onPage }: PagerProps) {
  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <div className="flex items-center justify-between gap-4">
      <span className="font-mono text-xs text-muted-foreground tabular-nums" aria-live="polite">
        {number.format(first)}–{number.format(last)} of {number.format(total)}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" className="rounded-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeftIcon aria-hidden="true" />
          Prev
        </Button>
        <Button variant="outline" size="sm" className="rounded-sm" disabled={last >= total} onClick={() => onPage(page + 1)}>
          Next
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
