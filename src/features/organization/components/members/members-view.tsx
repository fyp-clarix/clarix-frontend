"use client";

import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlusIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { mockAddMember, mockDeactivateMember, MOCK_MEMBERS, mockUpdateMember } from "../../mock/mock-data";
import { ROLE_LABEL } from "../../constants";
import { canManageMembers } from "../../lib/permissions";
import type { AddMemberValues } from "../../form-schemas";
import type { Member, MembershipRole } from "../../types";
import { useMockRows, useViewer } from "../../mock/use-mock-preview";
import { AddMemberDialog } from "./add-member-dialog";
import { DeactivateMemberDialog } from "./deactivate-member-dialog";
import { MembersTable } from "./members-table";

/** Workspace → Members: any member reads the list; an ORG_ADMIN manages it. */
export function MembersView() {
  const { orgId } = useParams<{ orgId: string }>();
  const viewer = useViewer(orgId);
  // TODO(backend): GET /api/v1/organizations/{orgId}/members?status=ACTIVE|INACTIVE → { items, total, limit, offset }. The server filters; drop the filter below.
  const { rows, setRows, isLoading, isError, retry } = useMockRows(MOCK_MEMBERS);
  const [tab, setTab] = useState<"active" | "former">("active");
  const [adding, setAdding] = useState(false);
  const [toDeactivate, setToDeactivate] = useState<Member | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const former = tab === "former";
  const canManage = Boolean(viewer.membership && canManageMembers(viewer.membership.role));
  const visible = rows?.filter((m) => m.status === (former ? "INACTIVE" : "ACTIVE"));

  async function addMember(values: AddMemberValues) {
    // TODO(backend): POST /api/v1/organizations/{orgId}/members { email, role } → 201 the member.
    // Every refusal is the one generic 409 "This account can't be added to the organization"; AddMemberDialog shows it inline.
    const created = await mockAddMember(values);
    setRows((current) => [...current, created]);
    toast.success(`${created.displayName} added`);
  }

  async function updateMember(row: Member, patch: Pick<Partial<Member>, "role" | "volunteerEnabled">, done: string) {
    setBusyId(row.id);
    try {
      // TODO(backend): PATCH /api/v1/organizations/{orgId}/members/{membershipId} { role?, volunteerEnabled? } → the member.
      // 409 "An organization needs at least one active ORG_ADMIN" → toast; the control keeps its old value.
      setRows(await mockUpdateMember(rows ?? [], row.id, patch));
      toast.success(done);
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't update the member. Try again."));
    } finally {
      setBusyId(null);
    }
  }

  async function deactivate(row: Member) {
    setBusyId(row.id);
    try {
      // TODO(backend): POST /api/v1/organizations/{orgId}/members/{membershipId}/deactivate → the member.
      // 409 "An organization needs at least one active ORG_ADMIN" → toast.
      setRows(await mockDeactivateMember(rows ?? [], row.id));
      toast.success(`${row.displayName} deactivated`);
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't deactivate the member. Try again."));
    } finally {
      setBusyId(null);
      setToDeactivate(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">Members</h1>
        {canManage && (
          <Button className="h-10 rounded-sm px-4" onClick={() => setAdding(true)}>
            <PlusIcon aria-hidden="true" />
            Add member
          </Button>
        )}
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as "active" | "former")}>
        <TabsList variant="line">
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="former">Former</TabsTrigger>
        </TabsList>
      </Tabs>

      <MembersTable
        rows={visible}
        isLoading={isLoading}
        isError={isError}
        former={former}
        canManage={canManage}
        selfAccountId={viewer.accountId}
        busyId={busyId}
        onRetry={retry}
        onRoleChange={(row, role: MembershipRole) => updateMember(row, { role }, `${row.displayName} is now ${ROLE_LABEL[role]}`)}
        onVolunteerChange={(row, volunteerEnabled) => updateMember(row, { volunteerEnabled }, volunteerEnabled ? `${row.displayName} can volunteer` : `${row.displayName} can no longer volunteer`)}
        onDeactivate={setToDeactivate}
      />

      <AddMemberDialog open={adding} onClose={() => setAdding(false)} onSubmit={addMember} />
      <DeactivateMemberDialog member={toDeactivate} pending={busyId !== null} onClose={() => setToDeactivate(null)} onConfirm={deactivate} />
    </div>
  );
}
