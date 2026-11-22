"use client";

import { SelectField, TextareaField } from "@/components/forms/form-controls";
import { FormDialog } from "@/components/forms/form-dialog";
import { TextField } from "@/features/auth/components/form-parts";
import { ApiError, errorMessage, type AidRequest, type UpdateRequestBody } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { requestDetailsSchema, type RequestDetailsValues } from "../../form-schemas";
import { useLocations } from "../../queries";

type RequestDetailsDialogProps = {
  open: boolean;
  request: AidRequest;
  onClose: () => void;
  onSubmit: (body: UpdateRequestBody) => Promise<void>;
};

/** Edits the title, description and place. The place is fixed once any item has a contribution. */
export function RequestDetailsDialog({ open, request, onClose, onSubmit }: RequestDetailsDialogProps) {
  const locations = useLocations();
  const form = useForm<RequestDetailsValues>({ resolver: zodResolver(requestDetailsSchema), defaultValues: { title: "", description: "", locationId: "" } });
  const { reset } = form;
  const placeLocked = request.items.some((item) => item.hasContribution);

  useEffect(() => {
    if (open) reset({ title: request.title, description: request.description, locationId: request.location.id });
  }, [open, request, reset]);

  async function submit(values: RequestDetailsValues) {
    const body: UpdateRequestBody = {};
    if (values.title.trim() !== request.title) body.title = values.title;
    if (values.description.trim() !== request.description) body.description = values.description;
    if (values.locationId !== request.location.id) body.locationId = values.locationId;
    try {
      if (Object.keys(body).length > 0) await onSubmit(body);
      onClose();
    } catch (error) {
      if (error instanceof ApiError && [400, 403, 409].includes(error.status)) {
        form.setError("root", { message: error.messages[0] ?? "This request can't be saved." });
      } else {
        toast.error(errorMessage(error, "Couldn't save the request. Try again."));
      }
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Edit request"
      description="Changes are public as soon as they're saved."
      submitLabel="Save request"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={form.handleSubmit(submit)}
    >
      <TextField control={form.control} name="title" label="Title" autoComplete="off" />
      <TextareaField control={form.control} name="description" label="What is needed and why" />
      <SelectField
        control={form.control}
        name="locationId"
        label="Place"
        placeholder="Choose a public place"
        options={(locations.data ?? []).map((l) => ({ value: l.id, label: `${l.name} · ${l.publicAddress}` }))}
        disabled={placeLocked || !locations.data}
        hint={placeLocked ? "Fixed: an item already has a contribution." : "Public places only."}
      />
    </FormDialog>
  );
}
