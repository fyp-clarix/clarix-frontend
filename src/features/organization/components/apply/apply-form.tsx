"use client";

import { SelectField } from "@/components/forms/form-controls";
import { FieldGroup } from "@/components/ui/field";
import { SubmitButton, TextField } from "@/features/auth/components/form-parts";
import { ApiError, applyFieldErrors, errorMessage } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { TYPE_OPTIONS } from "../../constants";
import {
  type ApplyOutput,
  applySchema,
  type ApplyValues,
} from "../../form-schemas";
import { SiteFields } from "./site-fields";

const FIELDS = ["name", "type", "verificationEvidenceRef"] as const;

type ApplyFormProps = {
  /** Filled in when applying again after a rejection. */
  initial?: Partial<ApplyValues>;
  onSubmit: (values: ApplyOutput) => Promise<void>;
};

/** The organization application: name, type, a text evidence reference and its optional sites. */
export function ApplyForm({ initial, onSubmit }: ApplyFormProps) {
  const form = useForm<ApplyValues, unknown, ApplyOutput>({
    resolver: zodResolver(applySchema),
    defaultValues: {
      name: initial?.name ?? "",
      type: initial?.type ?? "",
      verificationEvidenceRef: "",
      sites: initial?.sites ?? [],
    },
  });

  async function submit(values: ApplyOutput) {
    try {
      await onSubmit(values);
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) {
        const rest = applyFieldErrors(error, form.setError, FIELDS);
        if (rest.length) toast.error(rest.join(" "));
        return;
      }
      toast.error(
        errorMessage(error, "Couldn't submit the application. Try again."),
      );
    }
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(submit)}>
      <FieldGroup>
        <TextField
          control={form.control}
          name="name"
          label="Organization name"
          autoComplete="organization"
        />
        <SelectField
          control={form.control}
          name="type"
          label="Type"
          options={TYPE_OPTIONS}
          placeholder="Choose a type"
        />
        <TextField
          control={form.control}
          name="verificationEvidenceRef"
          label="Evidence reference"
          hint="A registration number or gazette reference. Only reviewers see it."
        />
        <SiteFields
          control={form.control}
          setValue={form.setValue}
          getFieldState={form.getFieldState}
        />
        <SubmitButton pending={form.formState.isSubmitting}>
          Submit application
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}
