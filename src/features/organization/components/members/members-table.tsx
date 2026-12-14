"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import {
  TableMessageRow,
  TableSkeletonRows,
  tableHeadClass,
} from "@/components/table/table-parts";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { dateFormat } from "@/lib/format";
import { ROLE_LABEL, ROLE_OPTIONS } from "../../constants";
import type { Member, MembershipRole } from "@/lib/api";

type MembersTableProps = {
  rows: Member[] | undefined;
  isLoading: boolean;
  isError: boolean;
  former: boolean;
  /** ORG_ADMIN controls; former members are never editable. */
  canManage: boolean;
  selfAccountId: string | null;
  busyId: string | null;
  onRetry: () => void;
  onRoleChange: (row: Member, role: MembershipRole) => void;
  onVolunteerChange: (row: Member, enabled: boolean) => void;
  onDeactivate: (row: Member) => void;
};

/** The member list. Scrolls sideways inside its card on narrow screens. */
export function MembersTable({
  rows,
  isLoading,
  isError,
  former,
  canManage,
  selfAccountId,
  busyId,
  onRetry,
  onRoleChange,
  onVolunteerChange,
  onDeactivate,
}: MembersTableProps) {
  const manage = canManage && !former;
  const columns = 4 + (former ? 1 : 0) + (manage ? 1 : 0);

  return (
    <div className="overflow-x-auto rounded-sm border border-border bg-card">
      <Table className="min-w-[720px]">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={cn(tableHeadClass, "pl-5")}>Name</TableHead>
            <TableHead className={tableHeadClass}>Role</TableHead>
            <TableHead className={tableHeadClass}>Volunteer</TableHead>
            <TableHead className={tableHeadClass}>Joined</TableHead>
            {former && (
              <TableHead className={cn(tableHeadClass, "pr-5")}>Left</TableHead>
            )}
            {manage && (
              <TableHead className={cn(tableHeadClass, "pr-5 text-right")}>
                <span className="sr-only">Actions</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableSkeletonRows columns={columns} />
          ) : isError ? (
            <TableMessageRow colSpan={columns}>
              <p className="text-sm text-muted-foreground">
                Couldn&apos;t load members.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 rounded-sm"
                onClick={onRetry}
              >
                Retry
              </Button>
            </TableMessageRow>
          ) : !rows?.length ? (
            <TableMessageRow colSpan={columns}>
              <p className="text-sm text-muted-foreground">
                {former ? "No former members." : "No members yet."}
              </p>
            </TableMessageRow>
          ) : (
            rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="max-w-80 py-3 pl-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <EntityAvatar
                      url={row.avatarUrl}
                      id={row.accountId}
                      name={row.displayName}
                      size={32}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">
                        {row.displayName}
                        {row.accountId === selfAccountId && (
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
                <TableCell>
                  {manage ? (
                    <Select
                      items={ROLE_OPTIONS}
                      value={row.role}
                      disabled={busyId === row.id}
                      onValueChange={(role) =>
                        role && onRoleChange(row, role as MembershipRole)
                      }
                    >
                      <SelectTrigger
                        size="sm"
                        aria-label={`Role for ${row.displayName}`}
                        className="w-40 rounded-sm"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        {ROLE_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <span className="font-mono text-xs text-muted-foreground">
                      {ROLE_LABEL[row.role]}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  {manage ? (
                    <Switch
                      className="data-checked:bg-chart-2"
                      checked={row.volunteerEnabled}
                      disabled={busyId === row.id}
                      onCheckedChange={(enabled) =>
                        onVolunteerChange(row, enabled)
                      }
                      aria-label={`Volunteer capability for ${row.displayName}`}
                    />
                  ) : (
                    <span className="font-mono text-xs text-muted-foreground">
                      {row.volunteerEnabled ? "Yes" : "No"}
                    </span>
                  )}
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                  {dateFormat.format(new Date(row.joinedAt))}
                </TableCell>
                {former && (
                  <TableCell className="pr-5 font-mono text-xs text-muted-foreground tabular-nums">
                    {row.endedAt && dateFormat.format(new Date(row.endedAt))}
                  </TableCell>
                )}
                {manage && (
                  <TableCell className="pr-5 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="rounded-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={busyId === row.id}
                      onClick={() => onDeactivate(row)}
                      aria-label={`Deactivate ${row.displayName}`}
                    >
                      Deactivate
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
