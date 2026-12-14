"use client";

import Link from "next/link";
import { useState } from "react";
import { PAGE_SIZE, useMyRequests } from "../../queries";
import { RequestsList } from "./requests-list";

/** /requests: the signed-in member's own requests, across events. An organization's requests are in its workspace. */
export function MyRequestsView() {
  const [page, setPage] = useState(1);
  const requests = useMyRequests({ page, pageSize: PAGE_SIZE });

  return (
    <main className="mx-auto grid w-full max-w-3xl flex-1 content-start gap-6 px-5 pt-26 pb-16">
      <div>
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
          My requests
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Requests you made as a member. To ask for help, open an active event.
        </p>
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
        empty={
          <>
            You haven&apos;t requested anything yet.{" "}
            <Link
              href="/events"
              className="text-foreground underline underline-offset-4"
            >
              Browse events
            </Link>
          </>
        }
      />
    </main>
  );
}
