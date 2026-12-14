"use client";

import { Skeleton } from "@/components/ui/skeleton";
import type { AccountStatus } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAccountCounts } from "../../queries";

type AccountStatsProps = {
  status?: AccountStatus;
  onSelect: (status: AccountStatus | undefined) => void;
};

const number = new Intl.NumberFormat("en-MY");

/** Three count tiles that double as the status filter. */
export function AccountStats({ status, onSelect }: AccountStatsProps) {
  const counts = useAccountCounts();
  const tiles = [
    { label: "All accounts", value: counts.data?.total, status: undefined },
    { label: "Active", value: counts.data?.active, status: "ACTIVE" as const },
    {
      label: "Suspended",
      value: counts.data?.suspended,
      status: "SUSPENDED" as const,
    },
  ];

  return (
    <div
      className="grid grid-cols-3 gap-3"
      role="group"
      aria-label="Filter by status"
    >
      {tiles.map((t) => {
        const selected = status === t.status;
        return (
          <button
            key={t.label}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(t.status)}
            className={cn(
              "flex flex-col items-start gap-2 rounded-sm border bg-card px-4 py-3.5 text-left transition-colors hover:border-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-5 sm:py-4",
              selected ? "border-foreground" : "border-border",
            )}
          >
            <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase sm:text-[11px]">
              {t.label}
            </span>
            {t.value === undefined ? (
              counts.isError ? (
                <span className="font-heading text-3xl leading-none font-extrabold text-muted-foreground sm:text-4xl">
                  —
                </span>
              ) : (
                <Skeleton className="h-8 w-14 sm:h-9" />
              )
            ) : (
              <span className="font-heading text-3xl leading-none font-extrabold text-foreground tabular-nums sm:text-4xl">
                {number.format(t.value)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
