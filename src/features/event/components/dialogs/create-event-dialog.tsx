"use client";

import { TextareaField } from "@/components/forms/form-controls";
import { FormDialog } from "@/components/forms/form-dialog";
import { PictureField } from "@/components/forms/picture-field";
import Image from "next/image";
import { TextField } from "@/features/auth/components/form-parts";
import { ApiError, applyFieldErrors, errorMessage } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  createEventSchema,
  type CreateEventOutput,
  type CreateEventValues,
} from "../../form-schemas";

const FIELDS = ["title", "description"] as const;
const EMPTY: CreateEventValues = { title: "", description: "" };

type CreateEventDialogProps = {
  open: boolean;
  onClose: () => void;
  /** The cover is optional; it is uploaded once the event exists. */
  onSubmit: (values: CreateEventOutput, cover: File | null) => Promise<void>;
};

/** Creates an official event. It waits for a lead organization until one accepts. */
export function CreateEventDialog({
  open,
  onClose,
  onSubmit,
}: CreateEventDialogProps) {
  const form = useForm<CreateEventValues, unknown, CreateEventOutput>({
    resolver: zodResolver(createEventSchema),
    defaultValues: EMPTY,
  });
  const { reset } = form;
  const [cover, setCover] = useState<File | null>(null);

  useEffect(() => {
    if (open) reset(EMPTY);
  }, [open, reset]);
  // Each opening starts without a cover (adjusted during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setCover(null);
  }

  async function submit(values: CreateEventOutput) {
    try {
      await onSubmit(values, cover);
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) {
        const rest = applyFieldErrors(error, form.setError, FIELDS);
        if (rest.length) form.setError("root", { message: rest.join(" ") });
      } else {
        toast.error(
          errorMessage(error, "Couldn't create the event. Try again."),
        );
      }
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="New event"
      description="It waits for its lead organization until one accepts."
      submitLabel="Create event"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={form.handleSubmit(submit)}
    >
      <TextField
        control={form.control}
        name="title"
        label="Title"
        autoComplete="off"
        hint="For example, Flood relief: Kota Bharu."
      />
      <TextareaField
        control={form.control}
        name="description"
        label="Description (optional)"
      />
      <PictureField
        file={cover}
        onChange={setCover}
        disabled={form.formState.isSubmitting}
        frame="wide"
        label="Cover picture (optional)"
        hint="The banner on the event's pages, cropped to 16:9. JPEG, PNG or WebP up to 5 MB. Avoid photos of real people or real disasters."
        placeholder={
          <Image
            src="/event-cover-placeholder.webp"
            alt=""
            fill
            unoptimized
            className="object-cover"
          />
        }
      />
    </FormDialog>
  );
}
