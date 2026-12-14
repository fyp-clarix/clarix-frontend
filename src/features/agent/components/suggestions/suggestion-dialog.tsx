"use client";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { Recommendation } from "@/lib/api";
import { XIcon } from "lucide-react";
import {
  PRIORITY_LABEL,
  priorityTone,
  suggestionHeadline,
} from "../../lib/priority";
import { SuggestionCard } from "./suggestion-card";
import { SuggestionIcon } from "./suggestion-icon";

/** A suggestion's full card (reasoning and decision) in a window; open while `suggestion` is set. */
export function SuggestionDialog({
  suggestion,
  orgId,
  onClose,
}: {
  suggestion: Recommendation | null;
  orgId?: string;
  onClose: () => void;
}) {
  const headline = suggestion ? suggestionHeadline(suggestion) : null;
  return (
    <Dialog
      open={suggestion !== null}
      onOpenChange={(next) => !next && onClose()}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-3rem)] gap-4 overflow-y-auto rounded-md p-6 sm:max-w-2xl"
      >
        {suggestion && headline && (
          <>
            <div className="flex items-start gap-3">
              <SuggestionIcon
                suggestion={suggestion}
                tone={priorityTone(suggestion)}
              />
              <div className="grid min-w-0 flex-1 gap-1">
                <DialogTitle className="font-heading text-2xl leading-none font-extrabold uppercase">
                  {headline.title}
                </DialogTitle>
                <p className="text-[13px] text-muted-foreground">
                  {PRIORITY_LABEL[priorityTone(suggestion)]}
                  {headline.detail && ` · ${headline.detail}`}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={onClose}
                className="grid size-8 place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <XIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
            <SuggestionCard
              suggestion={suggestion}
              orgId={orgId}
              showIcon={false}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
