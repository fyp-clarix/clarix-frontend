"use client";

import { SelectField } from "@/components/forms/form-controls";
import { FormDialog } from "@/components/forms/form-dialog";
import { TextField } from "@/features/auth/components/form-parts";
import { ApiError, applyFieldErrors, errorMessage } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ROLE_OPTIONS } from "../../constants";
import {
  addMemberSchema,
  type AddMemberOutput,
  type AddMemberValues,
} from "../../form-schemas";

const FIELDS = ["email", "role"] as const;
const EMPTY: AddMemberValues = { email: "", role: "" };

type AddMemberDialogProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: AddMemberOutput) => Promise<void>;
};

/** Adds an existing account by email. Every refusal reads the same on purpose, so it can't reveal who has an account. */
export function AddMemberDialog({
  open,
  onClose,
  onSubmit,
}: AddMemberDialogProps) {
  const form = useForm<AddMemberValues, unknown, AddMemberOutput>({
    resolver: zodResolver(addMemberSchema),
    defaultValues: EMPTY,
  });
  const { reset } = form;

  useEffect(() => {
    if (open) reset(EMPTY);
  }, [open, reset]);

  async function submit(values: AddMemberOutput) {
    try {
      await onSubmit(values);
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        form.setError("root", { message: error.messages[0] });
      } else if (error instanceof ApiError && error.status === 400) {
        const rest = applyFieldErrors(error, form.setError, FIELDS);
        if (rest.length) form.setError("root", { message: rest.join(" ") });
      } else {
        toast.error(errorMessage(error, "Couldn't add the member. Try again."));
      }
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Add a member"
      description="They need a Clarix account already. They join straight away."
      submitLabel="Add member"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={form.handleSubmit(submit)}
    >
      <TextField
        control={form.control}
        name="email"
        label="Email"
        type="email"
        autoComplete="off"
      />
      <SelectField
        control={form.control}
        name="role"
        label="Role"
        options={ROLE_OPTIONS}
        placeholder="Choose a role"
      />
    </FormDialog>
  );
}
