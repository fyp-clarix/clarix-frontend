"use client";

import { TextareaField } from "@/components/forms/form-controls";
import { FormDialog } from "@/components/forms/form-dialog";
import { TextField } from "@/features/auth/components/form-parts";
import { ApiError, applyFieldErrors, errorMessage } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { createEventSchema, type CreateEventOutput, type CreateEventValues } from "../../form-schemas";

const FIELDS = ["title", "description"] as const;
const EMPTY: CreateEventValues = { title: "", description: "" };

type CreateEventDialogProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: CreateEventOutput) => Promise<void>;
};

/** Creates an official event. It waits for a lead organization until one accepts. */
export function CreateEventDialog({ open, onClose, onSubmit }: CreateEventDialogProps) {
  const form = useForm<CreateEventValues, unknown, CreateEventOutput>({ resolver: zodResolver(createEventSchema), defaultValues: EMPTY });
  const { reset } = form;

  useEffect(() => {
    if (open) reset(EMPTY);
  }, [open, reset]);

  async function submit(values: CreateEventOutput) {
    try {
      await onSubmit(values);
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) {
        const rest = applyFieldErrors(error, form.setError, FIELDS);
        if (rest.length) form.setError("root", { message: rest.join(" ") });
      } else {
        toast.error(errorMessage(error, "Couldn't create the event. Try again."));
      }
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="New event"
      description="A simulated scenario. It waits for its lead organization until one accepts."
      submitLabel="Create event"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={form.handleSubmit(submit)}
    >
      <TextField control={form.control} name="title" label="Title" autoComplete="off" hint="For example, Simulated flood relief: Kota Bharu." />
      <TextareaField control={form.control} name="description" label="Description (optional)" />
    </FormDialog>
  );
}
