"use client";

import { Button } from "@/components/ui/button";
import type { ActionPart } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CheckIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { useAction } from "../queries";

const DONE: Record<string, string> = {
  CONFIRMED: "Confirmed",
  EXECUTED: "Done",
  CANCELLED: "Cancelled",
  FAILED: "Didn't go through",
  EXPIRED: "This card has expired",
};

/**
 * A change the copilot prepared. Nothing happens until the user confirms; either answer is sent as a turn and the
 * outcome streams back like any reply.
 */
export function ActionCard({
  part,
  answer,
  expired,
  busy,
  onAnswer,
  onAskAgain,
}: {
  part: ActionPart;
  /** The user's stored answer, when the history has one. */
  answer: "confirm" | "cancel" | null;
  /** The backend answered 409 to this card just now. */
  expired: boolean;
  busy: boolean;
  onAnswer: (decision: "confirm" | "cancel") => void;
  onAskAgain: () => void;
}) {
  const state = useAction(part.actionId, !answer && !expired);
  const status = expired ? "EXPIRED" : (state.data?.status ?? "PENDING");
  const open = !answer && status === "PENDING";
  const { title, fields, warning } = part.summary;

  return (
    <div
      className={cn(
        "grid gap-3 rounded-2xl rounded-tl-md border bg-card p-3.5 text-card-foreground",
        open ? "border-primary/60" : "border-border",
      )}
    >
      <p
        className={cn(
          "font-mono text-[10.5px] tracking-[0.14em] uppercase",
          open ? "text-primary" : "text-muted-foreground",
        )}
      >
        {open ? "Needs your OK" : "Prepared for you"}
      </p>
      <p className="text-[15px] leading-snug font-semibold">{title}</p>
      {fields.length > 0 && (
        <dl className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1.5 rounded-xl bg-muted/60 px-3 py-2.5 text-[13px] dark:bg-background/60">
          {fields.map((f, i) => (
            <div key={i} className="contents">
              <dt className="text-muted-foreground">{f.label}</dt>
              <dd className="min-w-0 break-words">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {warning && (
        <p className="flex gap-2 rounded-xl bg-amber-500/12 px-3 py-2 text-[13px] text-amber-800 dark:text-amber-300">
          <TriangleAlertIcon
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden="true"
          />
          {warning}
        </p>
      )}
      {open ? (
        <div className="flex gap-2">
          <Button
            size="sm"
            className="rounded-full px-3.5"
            disabled={busy}
            onClick={() => onAnswer("confirm")}
          >
            <CheckIcon aria-hidden="true" />
            Confirm
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="rounded-full px-3.5"
            disabled={busy}
            onClick={() => onAnswer("cancel")}
          >
            Cancel
          </Button>
        </div>
      ) : answer ? (
        <AnswerChip decision={answer} />
      ) : status === "EXPIRED" ? (
        <p className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
          This card has expired.
          <button
            type="button"
            className="font-medium text-primary underline-offset-2 hover:underline"
            disabled={busy}
            onClick={onAskAgain}
          >
            Ask again
          </button>
        </p>
      ) : (
        state.data && (
          <p className="font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
            {DONE[status] ?? status}
          </p>
        )
      )}
    </div>
  );
}

export function AnswerChip({ decision }: { decision: "confirm" | "cancel" }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] tracking-wide uppercase",
        decision === "confirm"
          ? "border-primary/40 text-primary"
          : "border-border text-muted-foreground",
      )}
    >
      {decision === "confirm" ? (
        <CheckIcon className="size-3" aria-hidden="true" />
      ) : (
        <XIcon className="size-3" aria-hidden="true" />
      )}
      {decision === "confirm" ? "You confirmed" : "You cancelled"}
    </span>
  );
}
