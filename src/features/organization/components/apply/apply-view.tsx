"use client";

import { BackLink } from "@/components/layout/back-link";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { mockApply, MOCK_PENDING_APPLICATION, MOCK_REJECTED_APPLICATION } from "../../mock/mock-data";
import type { ApplyValues } from "../../form-schemas";
import type { OrgApplication } from "../../types";
import { useMockPreview, useViewer } from "../../mock/use-mock-preview";
import { ApplicationStatus } from "./application-status";
import { ApplyForm } from "./apply-form";

/** /organizations/apply: the form, or the status of an existing application. */
export function ApplyView() {
  const viewer = useViewer();
  const { state } = useMockPreview();
  const router = useRouter();
  const pathname = usePathname();

  // TODO(backend): GET /api/v1/organizations/applications/mine → the latest application, or none.
  const [application, setApplication] = useState<OrgApplication | null>(
    state === "pending" ? MOCK_PENDING_APPLICATION : state === "rejected" ? MOCK_REJECTED_APPLICATION : null,
  );
  const [applyingAgain, setApplyingAgain] = useState(false);

  // The proxy only checks that a session cookie exists; an expired one lands here signed out
  useEffect(() => {
    if (!viewer.isLoading && !viewer.signedIn) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [viewer.isLoading, viewer.signedIn, pathname, router]);

  async function submit(values: ApplyValues) {
    // TODO(backend): POST /api/v1/organizations { name, type, verificationEvidenceRef } → 201 the application.
    // 409 "You are already an active member of an organization" or "You already have a pending application" → toast.
    const created = await mockApply(values);
    setApplication(created);
    setApplyingAgain(false);
    toast.success("Application submitted");
  }

  let content;
  if (viewer.isLoading || !viewer.signedIn || state === "loading") {
    content = (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  } else if (viewer.membership) {
    const { organizationId, organizationName } = viewer.membership;
    content = (
      <section className="rounded-sm border border-border bg-card p-5 sm:p-6">
        <p className="text-sm text-muted-foreground">You&apos;re already a member of</p>
        <h2 className="mt-1 font-heading text-3xl leading-tight font-extrabold text-foreground uppercase">{organizationName}</h2>
        <Link href={`/organizations/${organizationId}/workspace`} className={cn(buttonVariants({ variant: "outline" }), "mt-5 h-10 rounded-sm px-4")}>
          Open workspace
        </Link>
      </section>
    );
  } else if (application && !applyingAgain && application.verificationStatus !== "VERIFIED") {
    content = <ApplicationStatus application={application} onApplyAgain={() => setApplyingAgain(true)} />;
  } else {
    content = <ApplyForm initial={applyingAgain && application ? { name: application.name, type: application.type } : undefined} onSubmit={submit} />;
  }

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-5 pt-26 pb-16">
      <BackLink fallback="/organizations" className="mb-6 -ml-0.5" />
      <h1 className="mb-8 font-heading text-5xl leading-[0.9] font-extrabold text-foreground uppercase">Register an organization</h1>
      {content}
    </main>
  );
}
