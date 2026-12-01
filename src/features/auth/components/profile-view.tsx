"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { ImageUploadDialog } from "@/components/forms/image-upload-dialog";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MyWalletPanel } from "@/features/wallet/components/my-wallet-view";
import { useHydrated } from "@/hooks/use-hydrated";
import type { MembershipRole, PlatformRole } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  ArrowRightIcon,
  Building2Icon,
  CameraIcon,
  HandHeartIcon,
  RouteIcon,
  ShieldIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "../hooks/use-auth";
import { StaffCard } from "./staff-card";
import { useAvatarChange } from "../queries";

const ROLE_LABEL: Record<PlatformRole, string> = {
  SYSTEM_ADMIN: "System administrator",
  MEMBER: "Member",
};
const MEMBER_ROLE: Record<MembershipRole, string> = {
  ORG_ADMIN: "Org admin",
  LEAD_COORDINATOR: "Lead coordinator",
  COORDINATOR: "Coordinator",
  STAFF: "Staff",
};
const mono = "font-mono text-[11px] tracking-[0.12em] uppercase";

/** /profile: who you are, your picture, your organization, and your wallet underneath. */
export function ProfileView() {
  const { account, isLoading: sessionLoading } = useAuth();
  const isLoading = useHydrated() ? sessionLoading : true;
  const router = useRouter();
  const pathname = usePathname();
  const avatar = useAvatarChange();
  const [editingPicture, setEditingPicture] = useState(false);

  useEffect(() => {
    if (!isLoading && !account)
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [account, isLoading, pathname, router]);

  if (isLoading || !account) {
    return (
      <main
        className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-5 px-5 pt-26 pb-16"
        aria-busy="true"
      >
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-72 w-full" />
      </main>
    );
  }

  const admin = account.platformRole === "SYSTEM_ADMIN";
  const membership = account.membership;

  return (
    <main className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-6 px-5 pt-26 pb-16">
      {membership && !admin ? (
        // One block: who you are on the left, your staff badge hanging from its top-right edge. The badge's canvas
        // reaches up past the block's top, into the page's empty top margin, so the lanyard looks clipped on.
        <section
          aria-label="You and your organization"
          className="relative rounded-lg border border-border bg-card p-6 sm:p-7 lg:pr-[22rem]"
        >
          <div className="flex flex-wrap items-center gap-6">
            <div className="relative">
              <EntityAvatar
                url={account.avatarUrl}
                id={account.id}
                name={account.displayName}
                size={128}
                className="border border-border"
              />
              <button
                type="button"
                onClick={() => setEditingPicture(true)}
                aria-label="Change profile picture"
                className="absolute right-0 bottom-1 grid size-10 place-items-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <CameraIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid min-w-0 gap-1.5">
              <span className={cn(mono, "text-muted-foreground")}>
                {ROLE_LABEL[account.platformRole]}
              </span>
              <h1 className="font-heading text-5xl leading-[0.92] font-extrabold break-words text-foreground uppercase">
                {account.displayName}
              </h1>
              <span className="truncate text-[15px] text-muted-foreground">
                {account.email}
              </span>
              {!admin && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Link
                    href="/requests"
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "h-10 rounded-sm px-4",
                    )}
                  >
                    <HandHeartIcon aria-hidden="true" />
                    My requests
                  </Link>
                  <Link
                    href="/volunteer"
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "h-10 rounded-sm px-4",
                    )}
                  >
                    <RouteIcon aria-hidden="true" />
                    My missions
                  </Link>
                  <Link
                    href="/appeals/new"
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "h-10 rounded-sm px-4",
                    )}
                  >
                    Start an appeal
                  </Link>
                </div>
              )}
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-5">
            <EntityAvatar
              url={membership.organizationLogoUrl}
              id={membership.organizationId}
              name={membership.organizationName}
              size={36}
              kind="organization"
              className="rounded-sm"
            />
            <span className="grid min-w-0 flex-1">
              <span className="truncate text-sm font-semibold">
                {membership.organizationName}
              </span>
              <span className="text-xs text-muted-foreground">
                {MEMBER_ROLE[membership.role]}
              </span>
            </span>
            <Link
              href={`/organizations/${membership.organizationId}/workspace`}
              className={cn(buttonVariants(), "h-10 rounded-sm px-4")}
            >
              Open workspace <ArrowRightIcon aria-hidden="true" />
            </Link>
          </div>
          <StaffCard
            account={account}
            className="absolute -top-24 right-2 bottom-0 w-[21rem] max-lg:hidden"
          />
        </section>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section
            aria-label="You"
            className="flex flex-wrap items-center gap-6 rounded-lg border border-border bg-card p-6 sm:p-7"
          >
            <div className="relative">
              <EntityAvatar
                url={account.avatarUrl}
                id={account.id}
                name={account.displayName}
                size={128}
                className="border border-border"
              />
              <button
                type="button"
                onClick={() => setEditingPicture(true)}
                aria-label="Change profile picture"
                className="absolute right-0 bottom-1 grid size-10 place-items-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <CameraIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid min-w-0 gap-1.5">
              <span className={cn(mono, "text-muted-foreground")}>
                {ROLE_LABEL[account.platformRole]}
              </span>
              <h1 className="font-heading text-5xl leading-[0.92] font-extrabold break-words text-foreground uppercase">
                {account.displayName}
              </h1>
              <span className="truncate text-[15px] text-muted-foreground">
                {account.email}
              </span>
              {!admin && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Link
                    href="/requests"
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "h-10 rounded-sm px-4",
                    )}
                  >
                    <HandHeartIcon aria-hidden="true" />
                    My requests
                  </Link>
                  <Link
                    href="/volunteer"
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "h-10 rounded-sm px-4",
                    )}
                  >
                    <RouteIcon aria-hidden="true" />
                    My missions
                  </Link>
                  <Link
                    href="/appeals/new"
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "h-10 rounded-sm px-4",
                    )}
                  >
                    Start an appeal
                  </Link>
                </div>
              )}
            </div>
          </section>

          <section
            aria-label="Organization"
            className="grid content-between gap-4 rounded-lg bg-[#1a2026] p-6 text-[#fbfaf6]"
          >
            {admin ? (
              <>
                <span className={cn(mono, "text-[#e6c88d]")}>
                  Administration
                </span>
                <p className="flex items-center gap-3 text-lg font-semibold">
                  <ShieldIcon className="size-6" aria-hidden="true" />
                  Admin console
                </p>
                <Link
                  href="/admin"
                  className={cn(buttonVariants(), "h-10 rounded-sm px-4")}
                >
                  Open admin console <ArrowRightIcon aria-hidden="true" />
                </Link>
              </>
            ) : membership ? (
              <>
                <span className={cn(mono, "text-[#e6c88d]")}>
                  Your organization
                </span>
                <div className="flex items-center gap-3.5">
                  <EntityAvatar
                    url={membership.organizationLogoUrl}
                    id={membership.organizationId}
                    name={membership.organizationName}
                    size={56}
                    kind="organization"
                    className="rounded-md"
                  />
                  <div className="grid min-w-0">
                    <strong className="truncate text-[17px]">
                      {membership.organizationName}
                    </strong>
                    <span className="text-[13px] text-[#c9cfd4]">
                      {MEMBER_ROLE[membership.role]}
                    </span>
                  </div>
                </div>
                <Link
                  href={`/organizations/${membership.organizationId}/workspace`}
                  className={cn(buttonVariants(), "h-10 rounded-sm px-4")}
                >
                  Open workspace <ArrowRightIcon aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <span className={cn(mono, "text-[#e6c88d]")}>
                  No organization yet
                </span>
                <p className="flex items-start gap-3 text-[15px] text-[#c9cfd4]">
                  <Building2Icon
                    className="mt-0.5 size-5 shrink-0"
                    aria-hidden="true"
                  />
                  Run relief work as an NGO or agency? Register it to take part
                  in events.
                </p>
                <Link
                  href="/organizations/apply"
                  className={cn(buttonVariants(), "h-10 rounded-sm px-4")}
                >
                  Register an organization
                </Link>
              </>
            )}
          </section>
        </div>
      )}

      {/* The system admin has no wallet page: the backend refuses it the on-ramp, off-ramp and donating. */}
      {!admin && (
        <section
          id="wallet"
          aria-label="Wallet"
          className="scroll-mt-24 rounded-lg border border-border bg-card p-5 sm:p-7"
        >
          <MyWalletPanel />
        </section>
      )}

      <ImageUploadDialog
        open={editingPicture}
        onClose={() => setEditingPicture(false)}
        title="Profile picture"
        description="Shown to signed-in people you work with, never on public pages. JPEG, PNG or WebP up to 5 MB; avoid photos with personal details."
        frame="round"
        currentUrl={account.avatarUrl}
        placeholder={
          <EntityAvatar id={account.id} name={account.displayName} size={160} />
        }
        onUpload={(file) =>
          avatar.upload.mutateAsync(file).then(() => undefined)
        }
        onRemove={() => avatar.remove.mutateAsync()}
      />
    </main>
  );
}
