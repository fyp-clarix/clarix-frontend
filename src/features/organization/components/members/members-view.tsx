"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { ImageUploadDialog } from "@/components/forms/image-upload-dialog";
import { Pager } from "@/components/table/pager";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  errorMessage,
  type Member,
  type MembershipRole,
  type UpdateMemberBody,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import { ImageIcon, PlusIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ROLE_LABEL } from "../../constants";
import type { AddMemberOutput } from "../../form-schemas";
import { useViewer } from "../../hooks/use-viewer";
import { canManageMembers } from "../../lib/permissions";
import {
  MEMBERS_PAGE_SIZE,
  useAddMember,
  useDeactivateMember,
  useMembers,
  useUpdateMember,
} from "../../queries/members";
import { useLogoChange } from "../../queries/organization";
import { AddMemberDialog } from "./add-member-dialog";
import { DeactivateMemberDialog } from "./deactivate-member-dialog";
import { MembersTable } from "./members-table";

/** Workspace → Members: any member reads the list; an ORG_ADMIN manages it. */
export function MembersView() {
  const { orgId } = useParams<{ orgId: string }>();
  const viewer = useViewer();
  const [tab, setTab] = useState<"active" | "former">("active");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [editingLogo, setEditingLogo] = useState(false);
  const logo = useLogoChange(orgId);
  const [toDeactivate, setToDeactivate] = useState<Member | null>(null);

  const former = tab === "former";
  const { data, isLoading, isError, isPlaceholderData, refetch } = useMembers(
    orgId,
    {
      status: former ? "INACTIVE" : "ACTIVE",
      page,
      pageSize: MEMBERS_PAGE_SIZE,
    },
  );
  const add = useAddMember(orgId);
  const update = useUpdateMember(orgId, viewer.accountId);
  const deactivation = useDeactivateMember(orgId, viewer.accountId);
  const busyId = update.isPending
    ? update.variables.member.id
    : deactivation.isPending
      ? deactivation.variables.id
      : null;

  const canManage = Boolean(
    viewer.membership && canManageMembers(viewer.membership.role),
  );

  // The one generic 409 for any refusal is shown inside AddMemberDialog.
  async function addMember(values: AddMemberOutput) {
    const created = await add.mutateAsync(values);
    toast.success(`${created.displayName} added`);
  }

  // A 409 for the last ORG_ADMIN is a toast; the control keeps its old value because the list is refetched, not edited.
  async function updateMember(
    member: Member,
    body: UpdateMemberBody,
    done: string,
  ) {
    try {
      await update.mutateAsync({ member, body });
      toast.success(done);
    } catch (error) {
      toast.error(
        errorMessage(error, "Couldn't update the member. Try again."),
      );
    }
  }

  async function deactivate(member: Member) {
    try {
      await deactivation.mutateAsync(member);
      toast.success(`${member.displayName} deactivated`);
    } catch (error) {
      toast.error(
        errorMessage(error, "Couldn't deactivate the member. Try again."),
      );
    } finally {
      setToDeactivate(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
          Members
        </h1>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="h-10 rounded-sm px-4" onClick={() => setEditingLogo(true)}>
              <ImageIcon aria-hidden="true" />
              Organization logo
            </Button>
            <Button
              className="h-10 rounded-sm px-4"
              onClick={() => setAdding(true)}
            >
              <PlusIcon aria-hidden="true" />
              Add member
            </Button>
          </div>
        )}
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as "active" | "former");
          setPage(1);
        }}
      >
        <TabsList variant="line">
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="former">Former</TabsTrigger>
        </TabsList>
      </Tabs>

      <div
        className={cn("transition-opacity", isPlaceholderData && "opacity-60")}
        aria-busy={isPlaceholderData}
      >
        <MembersTable
          rows={data?.items}
          isLoading={isLoading}
          isError={isError}
          former={former}
          canManage={canManage}
          selfAccountId={viewer.accountId}
          busyId={busyId}
          onRetry={() => refetch()}
          onRoleChange={(row, role: MembershipRole) =>
            updateMember(
              row,
              { role },
              `${row.displayName} is now ${ROLE_LABEL[role]}`,
            )
          }
          onVolunteerChange={(row, volunteerEnabled) =>
            updateMember(
              row,
              { volunteerEnabled },
              volunteerEnabled
                ? `${row.displayName} can volunteer`
                : `${row.displayName} can no longer volunteer`,
            )
          }
          onDeactivate={setToDeactivate}
        />
      </div>

      <Pager
        page={page}
        pageSize={MEMBERS_PAGE_SIZE}
        total={data?.total ?? 0}
        onPage={setPage}
      />

      <AddMemberDialog
        open={adding}
        onClose={() => setAdding(false)}
        onSubmit={addMember}
      />
      <DeactivateMemberDialog
        member={toDeactivate}
        pending={busyId !== null}
        onClose={() => setToDeactivate(null)}
        onConfirm={deactivate}
      />
      {viewer.membership && (
        <ImageUploadDialog
          open={editingLogo}
          onClose={() => setEditingLogo(false)}
          title="Organization logo"
          description="Public: shown wherever your organization is named. JPEG, PNG or WebP up to 5 MB, cropped to a square."
          frame="square"
          currentUrl={viewer.membership.organizationLogoUrl}
          placeholder={<EntityAvatar id={orgId} name={viewer.membership.organizationName} size={160} kind="organization" />}
          onUpload={(file) => logo.upload.mutateAsync(file).then(() => undefined)}
          onRemove={() => logo.remove.mutateAsync()}
        />
      )}
    </div>
  );
}
