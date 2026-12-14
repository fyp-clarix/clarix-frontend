"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dateFormat } from "@/lib/format";
import { TYPE_LABEL } from "../../constants";
import type { OrgApplication } from "@/lib/api";

/** The applicant's own application: awaiting review, or rejected with the reviewer's reason. */
export function ApplicationStatus({
  application,
  onApplyAgain,
}: {
  application: OrgApplication;
  onApplyAgain: () => void;
}) {
  const rejected = application.verificationStatus === "REJECTED";

  return (
    <section
      className={cn(
        "rounded-sm border bg-card p-5 sm:p-6",
        rejected ? "border-destructive/50" : "border-border",
      )}
    >
      <p className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        <span
          className={cn(
            "size-1.5 rounded-full",
            rejected ? "bg-destructive" : "bg-primary",
          )}
          aria-hidden="true"
        />
        {rejected ? "Rejected" : "Awaiting review"}
      </p>
      <h2 className="mt-3 font-heading text-3xl leading-tight font-extrabold text-foreground uppercase">
        {application.name}
      </h2>

      <dl className="mt-5 grid gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Type</dt>
          <dd className="text-foreground">{TYPE_LABEL[application.type]}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Evidence reference</dt>
          <dd className="font-mono text-xs break-words text-foreground">
            {application.verificationEvidenceRef}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Sites</dt>
          <dd className="text-foreground">
            {application.sites.length
              ? application.sites.map((site) => (
                  <span key={site.id} className="block">
                    {site.name} · {site.publicAddress}
                  </span>
                ))
              : "None declared"}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Submitted</dt>
          <dd className="text-foreground">
            {dateFormat.format(new Date(application.createdAt))}
          </dd>
        </div>
        {rejected && (
          <div>
            <dt className="text-muted-foreground">Reviewer&apos;s reason</dt>
            <dd className="text-foreground">{application.reviewReason}</dd>
          </div>
        )}
      </dl>

      {rejected ? (
        <Button className="mt-6 h-10 rounded-sm px-4" onClick={onApplyAgain}>
          Apply again
        </Button>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground">
          A system administrator will review this. You&apos;ll become its
          organization admin if it&apos;s approved.
        </p>
      )}
    </section>
  );
}
