"use client";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { PublicRequest } from "@/lib/api";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { RequestDetail } from "./request-detail";

/** The event page's request window: large on desktop, full screen on phones. Its open state lives in ?request= so it can be linked. */
export function RequestModal({
  request,
  eventStatus,
  onClose,
  itemAction,
}: {
  request: PublicRequest | null;
  eventStatus: string;
  onClose: () => void;
  itemAction?: (item: PublicRequest["items"][number]) => ReactNode;
}) {
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-3rem)] gap-0 overflow-y-auto rounded-md p-0 sm:max-w-[1040px] max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none"
      >
        {request && (
          <>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute top-4 right-4 z-10 grid size-10 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <XIcon className="size-4" aria-hidden="true" />
            </button>
            <RequestDetail
              request={request}
              eventStatus={eventStatus}
              itemAction={itemAction}
              heading={
                <DialogTitle className="pr-12 font-heading text-4xl leading-[0.98] font-extrabold text-balance break-words text-foreground uppercase lg:pr-0">
                  {request.title}
                </DialogTitle>
              }
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
