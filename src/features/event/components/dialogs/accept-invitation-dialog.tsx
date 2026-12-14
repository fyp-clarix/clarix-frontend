"use client";

import { EventCover } from "@/components/display/event-cover";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import {
  ApiError,
  errorMessage,
  type AcceptInvitationBody,
  type OrganizationParticipation,
} from "@/lib/api";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { StockDeclarationList, useStockDeclaration } from "./stock-declaration";

type AcceptInvitationDialogProps = {
  orgId: string;
  /** The invitation to accept; null keeps the dialog closed. */
  invitation: OrganizationParticipation | null;
  onClose: () => void;
  onSubmit: (
    invitation: OrganizationParticipation,
    body: AcceptInvitationBody,
  ) => Promise<void>;
  /** Offers Decline on the first page; the caller confirms it. */
  onDecline?: (invitation: OrganizationParticipation) => void;
};

/**
 * Accepts an invitation in two pages: first whether to accept, then the stock to declare from the organization's own
 * inventory. Declaring is optional and more can be declared later from the event; declared stock leaves the inventory.
 * Nothing is saved until the last page: the acceptance and the stock commit together.
 */
export function AcceptInvitationDialog({
  orgId,
  invitation,
  onClose,
  onSubmit,
  onDecline,
}: AcceptInvitationDialogProps) {
  // Keep the last invitation so the text doesn't empty while the dialog fades out
  const [shown, setShown] = useState(invitation);
  const [rootError, setRootError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const declaration = useStockDeclaration(orgId);
  if (invitation && invitation !== shown) {
    setShown(invitation);
    declaration.reset();
    setRootError(null);
  }
  const isLead = shown?.role === "LEAD";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invitation || !declaration.check()) return;

    setPending(true);
    setRootError(null);
    try {
      await onSubmit(invitation, { contributions: declaration.contributions });
      onClose();
    } catch (error) {
      // 409: not enough stock (someone used it meanwhile), already answered, or the event moved on. 400: a row that isn't ours.
      if (
        error instanceof ApiError &&
        (error.status === 409 || error.status === 400)
      ) {
        setRootError(error.messages[0] ?? "This invitation can't be accepted.");
      } else {
        toast.error(
          errorMessage(error, "Couldn't accept the invitation. Try again."),
        );
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <FormDialog
      open={invitation !== null}
      onClose={onClose}
      pages={[
        {
          title: isLead ? "Accept leadership?" : "Accept invitation?",
          description:
            shown &&
            (isLead
              ? `Your organization is invited to lead ${shown.event.title}.`
              : `Your organization is invited to join ${shown.event.title}.`),
          nextLabel: "Accept",
          secondaryAction: onDecline && shown && (
            <Button
              type="button"
              variant="ghost"
              className="rounded-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => {
                onClose();
                onDecline(shown);
              }}
            >
              Decline
            </Button>
          ),
          content: shown && (
            <div className="grid gap-4">
              <EventCover
                url={shown.event.coverUrl}
                title={shown.event.title}
                className="aspect-[16/7] rounded-sm"
              />
              <ul className="grid list-disc gap-1.5 pl-5 text-sm text-muted-foreground marker:text-border">
                {isLead ? (
                  <>
                    <li>The event becomes active and public.</li>
                    <li>
                      Your lead coordinators invite other organizations and
                      decide on allocations.
                    </li>
                  </>
                ) : (
                  <li>
                    You can request for the event and work on its allocations
                    with the lead.
                  </li>
                )}
                <li>
                  Next, you can declare stock from your inventory. That&apos;s
                  optional, and you can add more later.
                </li>
              </ul>
            </div>
          ),
        },
        {
          title: "Declare stock",
          description:
            "Optional. Declared stock moves out of your inventory into this event, still labelled as yours. You can declare more later from the event.",
          content: <StockDeclarationList declaration={declaration} />,
        },
      ]}
      submitLabel={
        declaration.count
          ? `Accept and declare ${declaration.count}`
          : "Accept without stock"
      }
      pending={pending}
      rootError={rootError ?? undefined}
      rootAction={
        rootError && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 rounded-sm"
            onClick={() => void declaration.stock.refetch()}
          >
            Reload stock
          </Button>
        )
      }
      onSubmit={submit}
    />
  );
}
