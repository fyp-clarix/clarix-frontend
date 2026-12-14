"use client";

import { BackLink } from "@/components/layout/back-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useHydrated } from "@/hooks/use-hydrated";
import { loginPath, queryKeys } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { ApplyOutput } from "../../form-schemas";
import { useApply, useMyApplication } from "../../queries/organization";
import { ApplicationStatus } from "./application-status";
import { ApplyForm } from "./apply-form";

/** /organizations/apply: the form, or the status of an existing application. */
export function ApplyView() {
  const { account, isLoading: sessionLoading } = useAuth();
  const isLoading = useHydrated() ? sessionLoading : true;
  const loggedIn = Boolean(account);
  const membership = account?.membership ?? null;

  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const myApplication = useMyApplication(loggedIn);
  const application = myApplication.data ?? null;
  const apply = useApply();

  const [applyingAgain, setApplyingAgain] = useState(false);
  // Set once /auth/me has been refetched for a VERIFIED application, so the page stops waiting.
  const [refreshedMembership, setRefreshedMembership] = useState(false);

  // Approved, but the cached /auth/me predates it: wait for one refetch to bring the membership.
  // If it is still missing afterwards, the account has since left that organization and may apply again.
  const verifiedWithoutMembership =
    application?.verificationStatus === "VERIFIED" && !membership;
  const awaitingMembership = verifiedWithoutMembership && !refreshedMembership;

  // The proxy only checks that a session cookie exists; an expired one lands here signed out
  useEffect(() => {
    if (!isLoading && !loggedIn) router.replace(loginPath(pathname));
  }, [isLoading, loggedIn, pathname, router]);

  useEffect(() => {
    if (!awaitingMembership) return;
    queryClient
      .invalidateQueries({ queryKey: queryKeys.auth.me() })
      .finally(() => setRefreshedMembership(true));
  }, [awaitingMembership, queryClient]);

  async function submit(values: ApplyOutput) {
    await apply.mutateAsync(values);
    setApplyingAgain(false);
    toast.success("Application submitted");
  }

  let content;
  if (isLoading || !loggedIn || myApplication.isLoading || awaitingMembership) {
    content = (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  } else if (membership) {
    const { organizationId, organizationName } = membership;
    content = (
      <section className="rounded-sm border border-border bg-card p-5 sm:p-6">
        <p className="text-sm text-muted-foreground">
          You&apos;re already a member of
        </p>
        <h2 className="mt-1 font-heading text-3xl leading-tight font-extrabold text-foreground uppercase">
          {organizationName}
        </h2>
        <Link
          href={`/organizations/${organizationId}/workspace`}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "mt-5 h-10 rounded-sm px-4",
          )}
        >
          Open workspace
        </Link>
      </section>
    );
  } else if (
    application &&
    !applyingAgain &&
    application.verificationStatus !== "VERIFIED"
  ) {
    content = (
      <ApplicationStatus
        application={application}
        onApplyAgain={() => setApplyingAgain(true)}
      />
    );
  } else if (myApplication.isError) {
    content = (
      <section className="rounded-sm border border-border bg-card p-5 sm:p-6">
        <p className="text-sm text-muted-foreground">
          Couldn&apos;t load your application.
        </p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => myApplication.refetch()}
        >
          Try again
        </Button>
      </section>
    );
  } else {
    content = (
      <ApplyForm
        initial={
          applyingAgain && application
            ? {
                name: application.name,
                type: application.type,
                sites: application.sites.map(
                  ({ name, publicAddress, area, latitude, longitude }) => ({
                    name,
                    publicAddress,
                    area: area ?? "",
                    latitude,
                    longitude,
                  }),
                ),
              }
            : undefined
        }
        onSubmit={submit}
      />
    );
  }

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-5 pt-26 pb-16">
      <BackLink fallback="/organizations" className="mb-6 -ml-0.5" />
      <h1 className="mb-8 font-heading text-5xl leading-[0.9] font-extrabold text-foreground uppercase">
        Register an organization
      </h1>
      {content}
    </main>
  );
}
