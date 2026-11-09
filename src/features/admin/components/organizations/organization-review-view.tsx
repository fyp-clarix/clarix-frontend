"use client";

import { Pager } from "@/components/table/pager";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { mockReview, MOCK_REVIEW_QUEUE } from "@/features/organization/mock/mock-data";
import type { OrgReviewItem } from "@/features/organization/types";
import { useMockRows } from "@/features/organization/mock/use-mock-preview";
import { useState } from "react";
import { toast } from "sonner";
import { useReviewFilters, type ReviewStatus } from "../../hooks/use-review-filters";
import { OrganizationReviewTable } from "./organization-review-table";
import { ReviewDialog, type ReviewDecision, type ReviewRequest } from "./review-dialog";

const PAGE_SIZE = 20;

/** /admin/organizations: the application review queue. */
export function OrganizationReviewView() {
  const { status, page, update } = useReviewFilters();
  // TODO(backend): GET /api/v1/admin/organizations?status=&limit=&offset= → { items, total, limit, offset }. The server filters and pages; drop the two lines below.
  const { rows, setRows, isLoading, isError, retry } = useMockRows(MOCK_REVIEW_QUEUE);
  const matching = rows?.filter((r) => r.verificationStatus === status);
  const visible = matching?.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const [request, setRequest] = useState<ReviewRequest>(null);

  async function decide(row: OrgReviewItem, decision: ReviewDecision, reason: string) {
    // TODO(backend): POST /api/v1/admin/organizations/{id}/approve or /reject { reason } → the reviewed application.
    // 409 "Only a PENDING application can be reviewed" or "The applicant already belongs to another organization" → shown inside the dialog. A blank reason is a 400.
    const reviewed = await mockReview(row, decision === "approve" ? "VERIFIED" : "REJECTED", reason);
    setRows((current) => current.map((r) => (r.id === reviewed.id ? reviewed : r)));
    toast.success(`${row.name} ${decision === "approve" ? "approved" : "rejected"}`);
  }

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">Organizations</h1>

      <Tabs value={status} onValueChange={(value) => update({ status: value as ReviewStatus })}>
        <TabsList variant="line">
          <TabsTrigger value="PENDING">Pending</TabsTrigger>
          <TabsTrigger value="VERIFIED">Verified</TabsTrigger>
          <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
        </TabsList>
      </Tabs>

      <OrganizationReviewTable rows={visible} isLoading={isLoading} isError={isError} status={status} onRetry={retry} onDecide={(row, decision) => setRequest({ row, decision })} />

      <Pager page={page} pageSize={PAGE_SIZE} total={matching?.length ?? 0} onPage={(next) => update({ page: next })} />

      <ReviewDialog request={request} onClose={() => setRequest(null)} onSubmit={decide} />
    </div>
  );
}
