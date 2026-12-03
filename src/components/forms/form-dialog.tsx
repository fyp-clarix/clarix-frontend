"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { Loader2Icon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ComponentProps, FormEventHandler, ReactNode } from "react";

type FormDialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  submitLabel: string;
  submitVariant?: ComponentProps<typeof Button>["variant"];
  pending: boolean;
  /** A refusal that belongs to the whole form, shown above the buttons. */
  rootError?: string;
  /** Optional action beside the refusal, such as Reload. */
  rootAction?: ReactNode;
  onSubmit: FormEventHandler<HTMLFormElement>;
  /** Raise it above another open window (e.g. `z-80` over a z-70 window). */
  layerClassName?: string;
  children: ReactNode;
};

/** A dialog holding one form. It can't be dismissed while the form is submitting. */
export function FormDialog({ open, onClose, title, description, submitLabel, submitVariant = "default", pending, rootError, rootAction, onSubmit, layerClassName, children }: FormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !pending && onClose()}>
      <DialogContent className={cn("rounded-sm sm:max-w-md", layerClassName)} showCloseButton={false}>
        <form noValidate onSubmit={onSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl leading-tight font-extrabold uppercase">{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <FieldGroup>{children}</FieldGroup>
          {rootError && (
            <div className="flex items-start justify-between gap-3 text-sm text-destructive" role="alert">
              <p>{rootError}</p>
              {rootAction}
            </div>
          )}
          <DialogFooter className="rounded-b-sm">
            <Button type="button" variant="outline" className="rounded-sm" disabled={pending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant={submitVariant} className="rounded-sm" disabled={pending} aria-busy={pending}>
              {pending && <Loader2Icon className="motion-safe:animate-spin" aria-hidden="true" />}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
