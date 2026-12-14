"use client";

import { TextareaField } from "@/components/forms/form-controls";
import { FormDialog } from "@/components/forms/form-dialog";
import { ApiError, applyFieldErrors, errorMessage } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { cancelSchema, type CancelValues } from "../../form-schemas";
import { useCancelMission } from "../../queries/missions";

type CancelPortionDialogProps = {
  /** The mission to cancel; null keeps the dialog closed. */
  missionId: string | null;
  /** "60 packs", for the description. */
  portion: string;
  contributor: string;
  onClose: () => void;
};

/** Cancels a portion with a required reason. The stock returns to the event and the item needs it again. */
export function CancelPortionDialog({
  missionId,
  portion,
  contributor,
  onClose,
}: CancelPortionDialogProps) {
  const cancel = useCancelMission(missionId ?? "");
  const form = useForm<CancelValues>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: "" },
  });
  const { reset, setError } = form;
  // Keep the last wording so the description doesn't empty while the dialog fades out.
  const [copy, setCopy] = useState({ portion, contributor });
  if (
    missionId &&
    (copy.portion !== portion || copy.contributor !== contributor)
  )
    setCopy({ portion, contributor });

  useEffect(() => {
    if (missionId) reset({ reason: "" });
  }, [missionId, reset]);

  async function submit(values: CancelValues) {
    try {
      await cancel.mutateAsync({ reason: values.reason.trim() });
      toast.success("Portion cancelled. The stock went back to the event.");
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409)
        setError("root", { message: errorMessage(error, "Couldn't cancel.") });
      else if (applyFieldErrors(error, setError, ["reason"]).length)
        toast.error(errorMessage(error, "Couldn't cancel. Try again."));
    }
  }

  return (
    <FormDialog
      open={missionId !== null}
      onClose={onClose}
      title="Cancel this portion?"
      description={`The ${copy.portion} go back to ${copy.contributor}'s event stock, and the item needs them again. Volunteers are released.`}
      submitLabel="Cancel portion"
      submitVariant="destructive"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={form.handleSubmit(submit)}
    >
      <TextareaField
        control={form.control}
        name="reason"
        label="Reason"
        placeholder="Why this portion won't go ahead"
        hint="Everyone linked to the mission sees it. Up to 1000 characters."
      />
    </FormDialog>
  );
}
