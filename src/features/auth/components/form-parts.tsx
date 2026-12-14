"use client";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Loader2Icon } from "lucide-react";
import { type ComponentProps, type ReactNode } from "react";
import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from "react-hook-form";

// TOutput is what the schema turns the values into on submit, when it differs from what the fields hold.
type TextFieldProps<T extends FieldValues, TOutput = T> = {
  control: Control<T, unknown, TOutput>;
  name: Path<T>;
  label: string;
  hint?: ReactNode;
} & Pick<
  ComponentProps<"input">,
  "id" | "type" | "autoComplete" | "inputMode" | "placeholder" | "disabled"
>;

/** One labelled input bound to react-hook-form, with its hint and error. */
export function TextField<T extends FieldValues, TOutput = T>({
  control,
  name,
  label,
  hint,
  id,
  ...input
}: TextFieldProps<T, TOutput>) {
  // The input's id; pass one when two forms on a page share a field name.
  const fieldId = id ?? name;
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel
            htmlFor={fieldId}
            className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase"
          >
            {label}
          </FieldLabel>
          <Input
            {...field}
            {...input}
            id={fieldId}
            aria-invalid={fieldState.invalid}
            aria-describedby={hint ? `${fieldId}-hint` : undefined}
            className="h-11 rounded-sm px-3 text-base md:text-sm"
          />
          {hint && !fieldState.invalid && (
            <FieldDescription id={`${fieldId}-hint`}>{hint}</FieldDescription>
          )}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

/** The brass submit button, busy while the request runs. */
export function SubmitButton({
  pending,
  children,
}: {
  pending: boolean;
  children: ReactNode;
}) {
  return (
    <Button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="h-12 w-full rounded-sm font-heading text-lg font-bold tracking-[0.1em] uppercase"
    >
      {pending && (
        <Loader2Icon className="motion-safe:animate-spin" aria-hidden="true" />
      )}
      {children}
    </Button>
  );
}
