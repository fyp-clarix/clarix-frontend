"use client";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { PAGE_SIZE, useOrganizationRequests } from "../../queries";
import { RequestsList } from "../manage/requests-list";
import { RequestUrgencyBadge } from "@/features/agent/components/urgency/urgency-badge";

/** Workspace → Requests: the organization's own requests, readable by any member, with each open one's urgency. */
export function OrganizationRequestsView() {
  const { orgId } = useParams<{ orgId: string }>();
  const [page, setPage] = useState(1);
  const requests = useOrganizationRequests(orgId, {
    page,
    pageSize: PAGE_SIZE,
  });

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
            Requests
          </h1>
          <p className="mt-3 max-w-prose text-sm text-muted-foreground">
            Your organization&apos;s own shortfalls. An org admin, lead
            coordinator or coordinator makes one from an event your organization
            takes part in.
          </p>
        </div>
        <Link
          href={`/organizations/${orgId}/workspace/events`}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "h-10 rounded-sm px-4",
          )}
        >
          Your events
        </Link>
      </div>
      <RequestsList
        data={requests.data}
        isLoading={requests.isLoading}
        isError={requests.isError}
        isPlaceholderData={requests.isPlaceholderData}
        page={page}
        pageSize={PAGE_SIZE}
        onPage={setPage}
        onRetry={() => requests.refetch()}
        empty="Your organization hasn't requested anything yet."
        badge={(r) =>
          r.status === "OPEN" ? (
            <RequestUrgencyBadge eventId={r.event?.id} requestId={r.id} />
          ) : null
        }
      />
    </div>
  );
}
