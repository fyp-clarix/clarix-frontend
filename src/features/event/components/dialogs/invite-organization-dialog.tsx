"use client";

import { SelectField } from "@/components/forms/form-controls";
import { FormDialog } from "@/components/forms/form-dialog";
import { ApiError, errorMessage } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  inviteOrganizationSchema,
  type InviteOrganizationValues,
} from "../../form-schemas";
import { useVerifiedOrganizations } from "../../queries";

type InviteOrganizationDialogProps = {
  open: boolean;
  title: string;
  description: string;
  submitLabel: string;
  /** Organizations that can't be chosen: already invited or taking part. */
  excludeIds?: string[];
  /** Picked when the dialog opens, e.g. the organization Sirius suggested. */
  preselectId?: string;
  onClose: () => void;
  onSubmit: (organizationId: string) => Promise<void>;
};

/** Picks one verified organization to invite: the lead (system admin) or a participant (the named lead). */
export function InviteOrganizationDialog({
  open,
  title,
  description,
  submitLabel,
  excludeIds = [],
  preselectId = "",
  onClose,
  onSubmit,
}: InviteOrganizationDialogProps) {
  const organizations = useVerifiedOrganizations();
  const form = useForm<InviteOrganizationValues>({
    resolver: zodResolver(inviteOrganizationSchema),
    defaultValues: { organizationId: "" },
  });
  const { reset } = form;

  useEffect(() => {
    if (open) reset({ organizationId: preselectId });
  }, [open, reset, preselectId]);

  const options = (organizations.data ?? [])
    .filter((org) => !excludeIds.includes(org.id))
    .map((org) => ({ value: org.id, label: org.name }));

  async function submit(values: InviteOrganizationValues) {
    try {
      await onSubmit(values.organizationId);
      onClose();
    } catch (error) {
      // 400 (not verified) and 409 (already invited, or a lead invitation is waiting) belong to the whole form.
      if (
        error instanceof ApiError &&
        (error.status === 400 || error.status === 409)
      ) {
        form.setError("root", {
          message: error.messages[0] ?? "This organization can't be invited.",
        });
      } else {
        toast.error(
          errorMessage(error, "Couldn't send the invitation. Try again."),
        );
      }
    }
  }

  const placeholder = organizations.isLoading
    ? "Loading organizations…"
    : organizations.isError
      ? "Couldn't load organizations"
      : options.length
        ? "Choose an organization"
        : "No other verified organizations";

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      submitLabel={submitLabel}
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={form.handleSubmit(submit)}
    >
      <SelectField
        control={form.control}
        name="organizationId"
        label="Organization"
        options={options}
        placeholder={placeholder}
        disabled={!options.length}
        hint="Only verified organizations can be invited."
      />
    </FormDialog>
  );
}
