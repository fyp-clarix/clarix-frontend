"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { ArrowLeftIcon, ArrowRightIcon, Loader2Icon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useState,
  type ComponentProps,
  type FormEvent,
  type FormEventHandler,
  type ReactNode,
} from "react";

/** One page of a paged form: its own title, and a check that must pass before Next moves on. */
export type FormDialogPage = {
  title: ReactNode;
  description?: ReactNode;
  content: ReactNode;
  /** Runs on Next (or Enter); false keeps the user on this page, for example `() => form.trigger(["name"])`. */
  validate?: () => boolean | Promise<boolean>;
  /** Widens the window for this page, e.g. `sm:max-w-xl` for a map. */
  className?: string;
  /** The Next button's text on this page, e.g. "Accept" when the page asks a question. */
  nextLabel?: ReactNode;
  /** Replaces Cancel (or Back) on this page, e.g. a Decline button beside Accept. */
  secondaryAction?: ReactNode;
};

type FormDialogProps = {
  open: boolean;
  onClose: () => void;
  /** The title of a one-page form. A paged form takes each page's own title instead. */
  title?: ReactNode;
  description?: ReactNode;
  /** Splits the form into pages: Next moves on, Back returns, and only the last page submits. */
  pages?: FormDialogPage[];
  /** Controls the shown page, e.g. to jump back to a field the server refused. Uncontrolled when omitted. */
  page?: number;
  onPageChange?: (page: number) => void;
  submitLabel: string;
  submitVariant?: ComponentProps<typeof Button>["variant"];
  pending: boolean;
  /** A refusal that belongs to the whole form, shown above the buttons. */
  rootError?: string;
  /** Optional action beside the refusal, such as Reload. */
  rootAction?: ReactNode;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children?: ReactNode;
};

/**
 * A dialog holding one form, on one page or several. It can't be dismissed while the form is submitting, and it is
 * capped below the top navigation so a long form scrolls inside it rather than under the nav.
 */
export function FormDialog({
  open,
  onClose,
  title,
  description,
  pages,
  page: controlledPage,
  onPageChange,
  submitLabel,
  submitVariant = "default",
  pending,
  rootError,
  rootAction,
  onSubmit,
  children,
}: FormDialogProps) {
  const [ownPage, setOwnPage] = useState(0);
  const [checking, setChecking] = useState(false);
  // Each opening starts on the first page (adjusted during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && controlledPage === undefined) setOwnPage(0);
  }

  const count = pages?.length ?? 1;
  const index = Math.min(controlledPage ?? ownPage, count - 1);
  const current = pages?.[index];
  const last = index === count - 1;
  const busy = pending || checking;

  const go = (next: number) => {
    if (controlledPage === undefined) setOwnPage(next);
    onPageChange?.(next);
  };

  async function next() {
    if (!current) return;
    setChecking(true);
    try {
      if (current.validate && !(await current.validate())) return;
      go(index + 1);
    } finally {
      setChecking(false);
    }
  }

  // Enter on an earlier page means Next; only the last page submits.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    if (last) return onSubmit(event);
    event.preventDefault();
    void next();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => !value && !pending && onClose()}
    >
      <DialogContent
        className={cn(
          "flex max-h-[calc(100dvh-11rem)] flex-col overflow-hidden rounded-sm sm:max-w-md",
          current?.className,
        )}
        showCloseButton={false}
      >
        {/* The title and the buttons stay put; only the fields between them scroll. */}
        <form
          noValidate
          onSubmit={submit}
          className="flex min-h-0 flex-1 flex-col gap-5"
        >
          <DialogHeader className="shrink-0">
            {count > 1 && (
              // A full-width track of one segment per page, with the step count under it as the title's eyebrow.
              <div className="mb-1 grid gap-2.5" aria-hidden="true">
                <span className="flex gap-1.5">
                  {pages!.map((_, i) => (
                    <span
                      key={i}
                      className={cn(
                        "h-0.75 flex-1 rounded-full transition-colors duration-300",
                        i <= index ? "bg-primary" : "bg-border",
                      )}
                    />
                  ))}
                </span>
                <span className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase tabular-nums">
                  Step {index + 1} of {count}
                </span>
              </div>
            )}
            <DialogTitle className="font-heading text-2xl leading-tight font-extrabold uppercase">
              {current?.title ?? title}
            </DialogTitle>
            {(current ? current.description : description) && (
              <DialogDescription>
                {current ? current.description : description}
              </DialogDescription>
            )}
          </DialogHeader>
          <div className="-mx-4 -my-1 grid min-h-0 flex-1 gap-5 overflow-y-auto overscroll-contain px-4 py-1">
            {/* Every page stays mounted so its fields keep their values; only the current one shows. */}
            {pages ? (
              pages.map((p, i) => (
                <FieldGroup key={i} hidden={i !== index}>
                  {p.content}
                </FieldGroup>
              ))
            ) : (
              <FieldGroup>{children}</FieldGroup>
            )}
            {rootError && (
              <div
                className="flex items-start justify-between gap-3 text-sm text-destructive"
                role="alert"
              >
                <p>{rootError}</p>
                {rootAction}
              </div>
            )}
          </div>
          <DialogFooter className="shrink-0 rounded-b-sm">
            {current?.secondaryAction ? (
              current.secondaryAction
            ) : index > 0 ? (
              <Button
                type="button"
                variant="outline"
                className="rounded-sm"
                disabled={busy}
                onClick={() => go(index - 1)}
              >
                <ArrowLeftIcon aria-hidden="true" />
                Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="rounded-sm"
                disabled={pending}
                onClick={onClose}
              >
                Cancel
              </Button>
            )}
            {last ? (
              <Button
                type="submit"
                variant={submitVariant}
                className="rounded-sm"
                disabled={busy}
                aria-busy={pending}
              >
                {pending && (
                  <Loader2Icon
                    className="motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                )}
                {submitLabel}
              </Button>
            ) : (
              <Button type="submit" className="rounded-sm" disabled={busy}>
                {current?.nextLabel ?? "Next"}
                <ArrowRightIcon aria-hidden="true" />
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
