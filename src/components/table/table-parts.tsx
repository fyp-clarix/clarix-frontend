import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";
import type { ReactNode } from "react";

/** Header cell text shared by the work-page tables. */
export const tableHeadClass = "h-10 font-mono text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase";

/** Full-width row for a table's empty or error message. */
export function TableMessageRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="py-14 text-center whitespace-normal">
        {children}
      </TableCell>
    </TableRow>
  );
}

/** Placeholder rows while a table loads. */
export function TableSkeletonRows({ columns, rows = 5 }: { columns: number; rows?: number }) {
  return Array.from({ length: rows }, (_, r) => (
    <TableRow key={r} className="hover:bg-transparent" aria-hidden="true">
      {Array.from({ length: columns }, (_, c) => (
        <TableCell key={c} className="py-4 first:pl-5 last:pr-5">
          <Skeleton className={c === 0 ? "h-4 w-40" : "h-3 w-20"} />
        </TableCell>
      ))}
    </TableRow>
  ));
}
