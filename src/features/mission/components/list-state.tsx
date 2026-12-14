"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ReactNode } from "react";

type ListStateProps = {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  what: string;
  empty: ReactNode;
  onRetry: () => void;
  children: ReactNode;
};

/** Loading, error and empty states shared by the S4 lists; the list itself when there is something to show. */
export function ListState({
  isLoading,
  isError,
  isEmpty,
  what,
  empty,
  onRetry,
  children,
}: ListStateProps) {
  if (isLoading) {
    return (
      <div className="grid gap-2" aria-busy="true">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="rounded-sm border border-border bg-card px-5 py-10 text-center">
        <p className="text-sm text-muted-foreground">
          Couldn&apos;t load {what}.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-3 rounded-sm"
          onClick={onRetry}
        >
          Retry
        </Button>
      </div>
    );
  }
  if (isEmpty)
    return (
      <div className="rounded-sm border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
        {empty}
      </div>
    );
  return children;
}

/** The bordered list the S4 rows sit in. */
export function RowList({
  busy,
  children,
}: {
  busy?: boolean;
  children: ReactNode;
}) {
  return (
    <ul
      className="divide-y divide-border overflow-hidden rounded-sm border border-border bg-card transition-opacity aria-busy:opacity-60"
      aria-busy={busy}
    >
      {children}
    </ul>
  );
}
