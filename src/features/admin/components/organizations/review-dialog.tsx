"use client";

import { TextareaField } from "@/components/forms/form-controls";
import { FormDialog } from "@/components/forms/form-dialog";
import {
  reviewSchema,
  type ReviewValues,
} from "@/features/organization/form-schemas";
import type { ApplicationReviewRow } from "@/lib/api";
import { ApiError, errorMessage } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

export type ReviewDecision = "approve" | "reject";
export type ReviewRequest = {
  row: ApplicationReviewRow;
  decision: ReviewDecision;
} | null;

const COPY = {
  approve: {
    title: "Approve",
    body: "The organization becomes verified and the applicant becomes its organization admin.",
    submit: "Approve organization",
  },
  reject: {
    title: "Reject",
    body: "The applicant sees your reason and can apply again.",
    submit: "Reject application",
  },
} as const;

type ReviewDialogProps = {
  request: ReviewRequest;
  onClose: () => void;
  onSubmit: (
    row: ApplicationReviewRow,
    decision: ReviewDecision,
    reason: string,
  ) => Promise<void>;
};

/** Records a decision on an application. Both decisions require a reason. */
export function ReviewDialog({
  request,
  onClose,
  onSubmit,
}: ReviewDialogProps) {
  // Keep the last request so the text doesn't empty while the dialog fades out
  const [shown, setShown] = useState(request);
  if (request && request !== shown) setShown(request);

  const form = useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { reason: "" },
  });
  const { reset } = form;
  const copy = COPY[shown?.decision ?? "approve"];

  useEffect(() => {
    if (request) reset({ reason: "" });
  }, [request, reset]);

  async function submit(values: ReviewValues) {
    if (!request) return;
    try {
      await onSubmit(request.row, request.decision, values.reason.trim());
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        form.setError("root", { message: error.messages[0] });
      } else if (error instanceof ApiError && error.status === 400) {
        form.setError("reason", { message: "Enter a reason" });
      } else {
        toast.error(
          errorMessage(error, "Couldn't save the decision. Try again."),
        );
      }
    }
  }

  return (
    <FormDialog
      open={request !== null}
      onClose={onClose}
      title={`${copy.title} ${shown?.row.name ?? ""}?`}
      description={copy.body}
      submitLabel={copy.submit}
      submitVariant={shown?.decision === "reject" ? "destructive" : "default"}
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={form.handleSubmit(submit)}
    >
      <TextareaField control={form.control} name="reason" label="Reason" />
    </FormDialog>
  );
}
