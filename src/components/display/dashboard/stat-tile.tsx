import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ArrowUpRightIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";

/** One figure on the dashboard, linking to the page it summarises. A warning note turns the note red. */
export function StatTile({
  href,
  label,
  value,
  note,
  warn = false,
  icon: Icon,
  loading,
}: {
  href: string;
  label: string;
  value: string;
  note?: string | null;
  warn?: boolean;
  icon: LucideIcon;
  loading: boolean;
}) {
  return (
    <Link
      href={href}
      className="group grid content-between gap-3 rounded-md border border-border bg-card p-4 transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="flex items-center justify-between gap-2 font-mono text-[10.5px] tracking-[0.14em] text-muted-foreground uppercase">
        <span className="flex items-center gap-1.5">
          <Icon className="size-3.5" aria-hidden="true" />
          {label}
        </span>
        <ArrowUpRightIcon className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
      </span>
      {loading ? (
        <Skeleton className="h-9 w-16" />
      ) : (
        <span className="font-heading text-[2.6rem] leading-[0.85] font-extrabold tabular-nums">{value}</span>
      )}
      <span className={cn("min-h-4 truncate text-[12px]", warn ? "font-medium text-destructive" : "text-muted-foreground")}>{loading ? "" : note}</span>
    </Link>
  );
}
