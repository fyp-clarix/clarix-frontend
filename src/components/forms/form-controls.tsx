"use client";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ReactNode } from "react";
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";

export type SelectOption = { value: string; label: string };

// TOutput is what the schema turns the values into on submit, when it differs from what the fields hold.
type BaseProps<T extends FieldValues, TOutput = T> = {
  control: Control<T, unknown, TOutput>;
  name: Path<T>;
  label: string;
  hint?: ReactNode;
};

const labelClass = "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

/** A labelled select bound to react-hook-form; an empty string means nothing is chosen. */
export function SelectField<T extends FieldValues, TOutput = T>({
  control,
  name,
  label,
  hint,
  options,
  placeholder,
  disabled,
  onChosen,
}: BaseProps<T, TOutput> & { options: SelectOption[]; placeholder: string; disabled?: boolean; onChosen?: (value: string) => void }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name} className={labelClass}>
            {label}
          </FieldLabel>
          <Select
            items={options}
            value={field.value === "" ? null : field.value}
            disabled={disabled}
            onValueChange={(value) => {
              field.onChange(value ?? "");
              onChosen?.(value ?? "");
            }}
          >
            <SelectTrigger id={name} ref={field.ref} onBlur={field.onBlur} aria-invalid={fieldState.invalid} className="h-11 w-full rounded-sm px-3 data-[size=default]:h-11">
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hint && !fieldState.invalid && <FieldDescription>{hint}</FieldDescription>}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

/** A labelled multi-line input bound to react-hook-form. */
export function TextareaField<T extends FieldValues, TOutput = T>({ control, name, label, hint, placeholder }: BaseProps<T, TOutput> & { placeholder?: string }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name} className={labelClass}>
            {label}
          </FieldLabel>
          <Textarea
            {...field}
            id={name}
            placeholder={placeholder}
            aria-invalid={fieldState.invalid}
            className="min-h-24 rounded-sm px-3 py-2.5"
          />
          {hint && !fieldState.invalid && <FieldDescription>{hint}</FieldDescription>}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}
