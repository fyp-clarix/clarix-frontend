"use client";

import { TextareaField } from "@/components/forms/form-controls";
import { FormDialog } from "@/components/forms/form-dialog";
import { TextField } from "@/features/auth/components/form-parts";
import {
  ApiError,
  errorMessage,
  type AidRequest,
  type UpdateRequestBody,
} from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import {
  requestDetailsSchema,
  type RequestDetailsOutput,
  type RequestDetailsValues,
} from "../../form-schemas";
import { RequestPlaceField } from "../form/request-place-field";

type RequestDetailsDialogProps = {
  open: boolean;
  request: AidRequest;
  onClose: () => void;
  onSubmit: (body: UpdateRequestBody) => Promise<void>;
};

/** Edits the title, description and place. The place is fixed once any item has a contribution. */
export function RequestDetailsDialog({
  open,
  request,
  onClose,
  onSubmit,
}: RequestDetailsDialogProps) {
  const form = useForm<RequestDetailsValues, unknown, RequestDetailsOutput>({
    resolver: zodResolver(requestDetailsSchema),
    defaultValues: {
      title: "",
      description: "",
      place: { latitude: null, longitude: null, publicAddress: "", area: "" },
    },
  });
  const { reset } = form;
  const placeLocked = request.items.some((item) => item.hasContribution);

  useEffect(() => {
    if (open) {
      const { latitude, longitude, publicAddress, area } = request.location;
      reset({
        title: request.title,
        description: request.description,
        place: { latitude, longitude, publicAddress, area: area ?? "" },
      });
    }
  }, [open, request, reset]);

  async function submit(values: RequestDetailsOutput) {
    const body: UpdateRequestBody = {};
    if (values.title.trim() !== request.title) body.title = values.title;
    if (values.description.trim() !== request.description)
      body.description = values.description;
    // Any change to the point, address or town saves a new picked place.
    const { place } = values;
    const was = request.location;
    if (
      place.latitude !== was.latitude ||
      place.longitude !== was.longitude ||
      place.publicAddress !== was.publicAddress ||
      place.area !== (was.area ?? null)
    ) {
      body.place = place;
    }
    try {
      if (Object.keys(body).length > 0) await onSubmit(body);
      onClose();
    } catch (error) {
      if (error instanceof ApiError && [400, 403, 409].includes(error.status)) {
        form.setError("root", {
          message: error.messages[0] ?? "This request can't be saved.",
        });
      } else {
        toast.error(
          errorMessage(error, "Couldn't save the request. Try again."),
        );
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
      <TextField
        control={form.control}
        name="title"
        label="Title"
        autoComplete="off"
      />
      <TextareaField
        control={form.control}
        name="description"
        label="What is needed and why"
      />
      <RequestPlaceField
        form={
          form as unknown as UseFormReturn<
            { place: RequestDetailsValues["place"] },
            unknown,
            unknown
          >
        }
        idPrefix="edit-place"
        disabled={placeLocked}
        disabledHint="Fixed: an item already has a contribution."
      />
    </FormDialog>
  );
}
