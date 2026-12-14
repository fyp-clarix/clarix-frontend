"use client";

import { Pager } from "@/components/table/pager";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ApplicationReviewRow } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { toast } from "sonner";
import {
  useReviewFilters,
  type ReviewStatus,
} from "../../hooks/use-review-filters";
import { useApplications, useReviewApplication } from "../../queries";
import { OrganizationReviewTable } from "./organization-review-table";
import {
  ReviewDialog,
  type ReviewDecision,
  type ReviewRequest,
} from "./review-dialog";

const PAGE_SIZE = 20;

/** /admin/organizations: the application review queue. */
export function OrganizationReviewView() {
  const { status, page, update } = useReviewFilters();
  const { data, isLoading, isError, isPlaceholderData, refetch } =
    useApplications({ status, page, pageSize: PAGE_SIZE });
  const approve = useReviewApplication("approve");
  const reject = useReviewApplication("reject");
  const [request, setRequest] = useState<ReviewRequest>(null);

  // A 409 (already reviewed, or the applicant joined another organization) is shown inside the dialog.
  async function decide(
    row: ApplicationReviewRow,
    decision: ReviewDecision,
    reason: string,
  ) {
    await (decision === "approve" ? approve : reject).mutateAsync({
      id: row.id,
      reason,
    });
    toast.success(
      `${row.name} ${decision === "approve" ? "approved" : "rejected"}`,
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
        Organizations
      </h1>

      <Tabs
        value={status}
        onValueChange={(value) => update({ status: value as ReviewStatus })}
      >
        <TabsList variant="line">
          <TabsTrigger value="PENDING">Pending</TabsTrigger>
          <TabsTrigger value="VERIFIED">Verified</TabsTrigger>
          <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
        </TabsList>
      </Tabs>

      <div
        className={cn("transition-opacity", isPlaceholderData && "opacity-60")}
        aria-busy={isPlaceholderData}
      >
        <OrganizationReviewTable
          rows={data?.items}
          isLoading={isLoading}
          isError={isError}
          status={status}
          onRetry={() => refetch()}
          onDecide={(row, decision) => setRequest({ row, decision })}
        />
      </div>

      <Pager
        page={page}
        pageSize={PAGE_SIZE}
        total={data?.total ?? 0}
        onPage={(next) => update({ page: next })}
      />

      <ReviewDialog
        request={request}
        onClose={() => setRequest(null)}
        onSubmit={decide}
      />
    </div>
  );
}
