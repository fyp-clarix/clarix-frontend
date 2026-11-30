"use client";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { ArrowRightIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";

/** A small "3 waiting →" link that stands in for a whole section; it opens a ListModal. Quiet when nothing waits. */
export function CountLink({ count, loading, label, empty, onOpen }: { count: number; loading?: boolean; label: string; empty: string; onOpen: () => void }) {
  if (loading) return <span className="h-8 w-32 animate-pulse rounded-full bg-muted" aria-hidden="true" />;
  const waiting = count > 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className={cn(
        "inline-flex h-8 items-center gap-2 rounded-full border px-3.5 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        waiting ? "border-primary text-primary hover:bg-primary/8" : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {waiting && (
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex size-full rounded-full bg-primary opacity-60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-primary" />
        </span>
      )}
      {waiting ? `${count} ${label}` : empty}
      <ArrowRightIcon className="size-3.5" aria-hidden="true" />
    </button>
  );
}

/** A list in a window, for things that wait for an answer (invitations, proposals to decide). */
export function ListModal({ open, onClose, title, description, children }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent showCloseButton={false} className="z-70 max-h-[calc(100dvh-3rem)] gap-4 overflow-y-auto rounded-md p-6 sm:max-w-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="grid gap-1">
            <DialogTitle className="font-heading text-3xl leading-none font-extrabold text-foreground uppercase">{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full border border-border hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring">
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function InvitationsLink({ count, loading, onOpen }: { count: number; loading?: boolean; onOpen: () => void }) {
  return <CountLink count={count} loading={loading} label={count === 1 ? "invitation" : "invitations"} empty="No invitations" onOpen={onOpen} />;
}

export function InvitationsModal({ open, onClose, count, children }: { open: boolean; onClose: () => void; count: number; children: ReactNode }) {
  return (
    <ListModal open={open} onClose={onClose} title="Invitations" description={count ? "Events asking your organization to lead or take part." : undefined}>
      {count ? children : <p className="py-6 text-center text-sm text-muted-foreground">No invitations waiting.</p>}
    </ListModal>
  );
}
