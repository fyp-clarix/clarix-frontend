"use client";

import { BackLink } from "@/components/layout/back-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { PencilIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { usePublicAppeal } from "../../queries";
import { RequestDetail } from "../public/request-detail";

/** /appeals/[appealId]: one appeal, public, with Donate on each item. Its owner manages it at /requests/[id]. */
export function AppealView() {
  const { appealId } = useParams<{ appealId: string }>();
  const { account } = useAuth();
  const appeal = usePublicAppeal(appealId);

  if (appeal.isLoading) {
    return (
      <main
        className="mx-auto grid w-full max-w-6xl flex-1 gap-5 px-5 pt-26 pb-16"
        aria-busy="true"
      >
        <Skeleton className="h-[28rem] w-full" />
      </main>
    );
  }
  if (appeal.isError || !appeal.data) {
    const missing =
      appeal.error instanceof ApiError && appeal.error.status === 404;
    return (
      <main className="mx-auto grid w-full max-w-md flex-1 content-start gap-3 px-5 pt-26 pb-16">
        <BackLink
          fallback="/appeals"
          label="Appeals"
          className="-ml-0.5 justify-self-start"
        />
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">
          {missing ? "Appeal not found" : "Couldn't load this appeal"}
        </h1>
        {!missing && (
          <Button
            variant="outline"
            size="sm"
            className="justify-self-start rounded-sm"
            onClick={() => appeal.refetch()}
          >
            Retry
          </Button>
        )}
      </main>
    );
  }

  const data = appeal.data;
  // A shortcut for the owner; the manage page itself checks access.
  const mine =
    account &&
    (data.requester.organization
      ? account.membership?.organizationId === data.requester.organization.id
      : false);
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-5 px-5 pt-26 pb-16">
      <BackLink
        fallback="/appeals"
        label="Appeals"
        className="-ml-0.5 justify-self-start"
      />
      <div className="overflow-hidden rounded-md border border-border bg-card">
        <RequestDetail
          request={data}
          eventStatus="ACTIVE"
          kind="Appeal"
          heading={
            <h1 className="font-heading text-5xl leading-[0.95] font-extrabold text-balance text-foreground uppercase">
              {data.title}
            </h1>
          }
          actions={
            mine && (
              <Link
                href={`/requests/${data.id}`}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "h-10 rounded-sm px-4",
                )}
              >
                <PencilIcon aria-hidden="true" />
                Manage
              </Link>
            )
          }
        />
      </div>
    </main>
  );
}
