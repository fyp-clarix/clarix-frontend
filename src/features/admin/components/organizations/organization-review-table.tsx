"use client";

import {
  TableMessageRow,
  TableSkeletonRows,
  tableHeadClass,
} from "@/components/table/table-parts";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TYPE_LABEL } from "@/features/organization/constants";
import { dateFormat } from "@/lib/format";
import type { ApplicationReviewRow } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { ReviewStatus } from "../../hooks/use-review-filters";
import type { ReviewDecision } from "./review-dialog";

type OrganizationReviewTableProps = {
  rows: ApplicationReviewRow[] | undefined;
  isLoading: boolean;
  isError: boolean;
  status: ReviewStatus;
  onRetry: () => void;
  onDecide: (row: ApplicationReviewRow, decision: ReviewDecision) => void;
};

const EMPTY: Record<ReviewStatus, string> = {
  PENDING: "No applications waiting for review.",
  VERIFIED: "No verified organizations yet.",
  REJECTED: "No rejected applications.",
};

/** One review tab. Pending rows offer the decisions; reviewed rows show the reason. */
export function OrganizationReviewTable({
  rows,
  isLoading,
  isError,
  status,
  onRetry,
  onDecide,
}: OrganizationReviewTableProps) {
  const pending = status === "PENDING";
  const columns = 5;

  return (
    <div className="overflow-x-auto rounded-sm border border-border bg-card">
      <Table className="min-w-[860px]">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={cn(tableHeadClass, "pl-5")}>
              Organization
            </TableHead>
            <TableHead className={tableHeadClass}>Applicant</TableHead>
            <TableHead className={tableHeadClass}>Evidence</TableHead>
            <TableHead className={tableHeadClass}>
              {pending ? "Submitted" : "Reviewed"}
            </TableHead>
            <TableHead
              className={cn(tableHeadClass, "pr-5", pending && "text-right")}
            >
              {pending ? <span className="sr-only">Actions</span> : "Reason"}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableSkeletonRows columns={columns} />
          ) : isError ? (
            <TableMessageRow colSpan={columns}>
              <p className="text-sm text-muted-foreground">
                Couldn&apos;t load applications.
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
              <p className="text-sm text-muted-foreground">{EMPTY[status]}</p>
            </TableMessageRow>
          ) : (
            rows.map((row) => (
              <TableRow key={row.id} className="align-top">
                <TableCell className="max-w-64 py-3 pl-5 whitespace-normal">
                  <div className="font-medium text-foreground">{row.name}</div>
                  <div className="font-mono text-xs text-muted-foreground">
                    {TYPE_LABEL[row.type]}
                  </div>
                </TableCell>
                <TableCell className="max-w-56 py-3">
                  <div className="truncate text-foreground">
                    {row.applicant.displayName}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {row.applicant.email}
                  </div>
                </TableCell>
                <TableCell className="max-w-56 py-3 font-mono text-xs break-words whitespace-normal text-muted-foreground">
                  {row.verificationEvidenceRef}
                  {row.sites.length > 0 && (
                    <span
                      className="mt-1 block font-sans text-muted-foreground"
                      title={row.sites
                        .map((s) => `${s.name}, ${s.publicAddress}`)
                        .join("\n")}
                    >
                      {row.sites.length === 1
                        ? `Site: ${row.sites[0].name}`
                        : `${row.sites.length} sites: ${row.sites.map((s) => s.name).join(", ")}`}
                    </span>
                  )}
                </TableCell>
                <TableCell className="py-3 font-mono text-xs text-muted-foreground tabular-nums">
                  {dateFormat.format(
                    new Date(
                      pending
                        ? row.createdAt
                        : (row.reviewedAt ?? row.createdAt),
                    ),
                  )}
                </TableCell>
                {pending ? (
                  <TableCell className="py-3 pr-5 text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        className="rounded-sm"
                        onClick={() => onDecide(row, "approve")}
                        aria-label={`Approve ${row.name}`}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="rounded-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => onDecide(row, "reject")}
                        aria-label={`Reject ${row.name}`}
                      >
                        Reject
                      </Button>
                    </div>
                  </TableCell>
                ) : (
                  <TableCell className="max-w-64 py-3 pr-5 text-sm whitespace-normal text-foreground">
                    {row.reviewReason}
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
