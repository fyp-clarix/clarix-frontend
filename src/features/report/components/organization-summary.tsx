"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { dateFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CameraIcon, ExternalLinkIcon } from "lucide-react";
import Link from "next/link";
import { useOrganizationProfile } from "../queries";

const TYPE: Record<string, string> = {
  NGO: "NGO",
  GOVERNMENT_AGENCY: "Government agency",
};

/**
 * The workspace's organization card: logo, name, type, verification and its public counts, with the public profile link.
 * onEditLogo puts a camera button on the logo, for an ORG_ADMIN.
 */
export function OrganizationSummary({
  orgId,
  onEditLogo,
}: {
  orgId: string;
  onEditLogo?: () => void;
}) {
  const profile = useOrganizationProfile(orgId);
  if (profile.isLoading) return <Skeleton className="h-40 w-full rounded-lg" />;
  if (!profile.data) return null;
  const { organization: org, totals } = profile.data;

  return (
    <section
      aria-label="Organization"
      className="flex flex-wrap items-center gap-6 rounded-lg border border-border bg-card p-6 sm:p-7"
    >
      <div className="relative">
        <EntityAvatar
          url={org.logoUrl}
          id={org.id}
          name={org.name}
          size={112}
          kind="organization"
          className="rounded-lg border border-border"
        />
        {onEditLogo && (
          <button
            type="button"
            onClick={onEditLogo}
            aria-label="Change organization logo"
            className="absolute -right-2 -bottom-2 grid size-10 place-items-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <CameraIcon className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="grid min-w-0 flex-1 gap-1.5">
        <span className="font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
          {TYPE[org.type] ?? org.type}
          {org.verifiedAt &&
            ` · verified ${dateFormat.format(new Date(org.verifiedAt))}`}
        </span>
        <h1 className="font-heading text-5xl leading-[0.92] font-extrabold text-foreground uppercase">
          {org.name}
        </h1>
        <span className="text-sm text-muted-foreground">
          {totals.eventsLed} events led · {totals.eventsJoined} joined ·{" "}
          {totals.missionsCompleted} missions completed
        </span>
      </div>
      <Link
        href={`/organizations/${org.id}`}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "h-10 rounded-sm px-4",
        )}
      >
        Public profile
        <ExternalLinkIcon aria-hidden="true" />
      </Link>
    </section>
  );
}
