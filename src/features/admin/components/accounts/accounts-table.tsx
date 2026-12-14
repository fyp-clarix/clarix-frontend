"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AccountStatus, AdminAccountRow, PlatformRole } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StatusAction } from "./status-dialog";

type AccountsTableProps = {
  rows: AdminAccountRow[] | undefined;
  isLoading: boolean;
  isError: boolean;
  /** The signed-in admin, who can't suspend themself. */
  selfId: string;
  onRetry: () => void;
  onClearFilters: (() => void) | null;
  onAction: (row: AdminAccountRow, action: StatusAction) => void;
};

const ROLE: Record<PlatformRole, string> = {
  SYSTEM_ADMIN: "Admin",
  MEMBER: "Member",
};

const STATUS: Record<AccountStatus, { label: string; dot: string }> = {
  ACTIVE: { label: "Active", dot: "bg-chart-2" },
  SUSPENDED: { label: "Suspended", dot: "bg-destructive" },
  CLOSED: { label: "Closed", dot: "bg-muted-foreground" },
};

const COLUMNS = 5;
const head =
  "h-10 font-mono text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase";

// Active accounts can be suspended and suspended ones reactivated; your own row and closed accounts have no action.
function actionFor(row: AdminAccountRow, selfId: string): StatusAction | null {
  if (row.id === selfId) return null;
  if (row.status === "ACTIVE") return "suspend";
  if (row.status === "SUSPENDED") return "reactivate";
  return null;
}

/** The account list, with loading, empty and error states. Scrolls sideways inside its card on narrow screens. */
export function AccountsTable({
  rows,
  isLoading,
  isError,
  selfId,
  onRetry,
  onClearFilters,
  onAction,
}: AccountsTableProps) {
  return (
    <div className="overflow-x-auto rounded-sm border border-border bg-card">
      <Table className="min-w-[640px]">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={cn(head, "pl-5")}>Name</TableHead>
            <TableHead className={head}>Role</TableHead>
            <TableHead className={head}>Status</TableHead>
            <TableHead className={head}>Joined</TableHead>
            <TableHead className={cn(head, "pr-5 text-right")}>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && !rows ? (
            Array.from({ length: 5 }, (_, i) => (
              <TableRow key={i} className="hover:bg-transparent">
                <TableCell className="py-3.5 pl-5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="mt-1.5 h-3 w-48" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-3 w-14" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-3 w-20" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-3 w-24" />
                </TableCell>
                <TableCell className="pr-5" />
              </TableRow>
            ))
          ) : isError && !rows ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={COLUMNS} className="py-14 text-center">
                <p className="text-sm text-muted-foreground">
                  Couldn&apos;t load accounts.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 rounded-sm"
                  onClick={onRetry}
                >
                  Retry
                </Button>
              </TableCell>
            </TableRow>
          ) : !rows?.length ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={COLUMNS} className="py-14 text-center">
                <p className="text-sm text-muted-foreground">
                  No accounts match.
                </p>
                {onClearFilters && (
                  <Button
                    variant="link"
                    size="sm"
                    className="mt-1 text-foreground"
                    onClick={onClearFilters}
                  >
                    Clear filters
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => {
              const action = actionFor(row, selfId);
              const status = STATUS[row.status];
              return (
                <TableRow key={row.id}>
                  <TableCell className="max-w-80 py-3 pl-5">
                    <div className="flex min-w-0 items-center gap-3">
                      <EntityAvatar
                        url={row.avatarUrl}
                        id={row.id}
                        name={row.displayName}
                        size={32}
                      />
                      <div className="min-w-0">
                        <div className="truncate font-medium text-foreground">
                          {row.displayName}
                          {row.id === selfId && (
                            <span className="ml-2 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                              You
                            </span>
                          )}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {row.email}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {ROLE[row.platformRole]}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-2 text-sm">
                      <span
                        className={cn("size-1.5 rounded-full", status.dot)}
                        aria-hidden="true"
                      />
                      {status.label}
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                    {dateFormat.format(new Date(row.createdAt))}
                  </TableCell>
                  <TableCell className="pr-5 text-right">
                    {action && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className={cn(
                          "rounded-sm",
                          action === "suspend"
                            ? "text-destructive hover:bg-destructive/10 hover:text-destructive"
                            : "text-foreground",
                        )}
                        onClick={() => onAction(row, action)}
                        aria-label={`${action === "suspend" ? "Suspend" : "Reactivate"} ${row.displayName}`}
                      >
                        {action === "suspend" ? "Suspend" : "Reactivate"}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
