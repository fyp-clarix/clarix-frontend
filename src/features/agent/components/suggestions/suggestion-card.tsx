"use client";

import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  ApiError,
  type EvidenceReason,
  type ProposedAction,
  type Recommendation,
  type ScoreBreakdown,
} from "@/lib/api";
import { EVIDENCE_REASON } from "@/features/notification/lib/copy";
import { dateTimeFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  ACKNOWLEDGE_ONLY,
  SUGGESTION_KIND,
  SUGGESTION_STATUS,
} from "../../constants";
import {
  PRIORITY_LABEL,
  priorityTone,
  suggestionHeadline,
} from "../../lib/priority";
import { useDecideRecommendation, useRecommendation } from "../../queries";
import { SuggestionIcon } from "./suggestion-icon";

export type SuggestionData = Pick<
  Recommendation,
  "id" | "type" | "status" | "explanation" | "eventId"
> & {
  proposedAction: Record<string, unknown> | null;
  scoreBreakdown: Record<string, unknown> | null;
  staleReason?: string | null;
  decision?: Recommendation["decision"];
  /** Names of what it is about; when present the card leads with a short title. */
  subject?: Recommendation["subject"];
  createdAt?: string;
};

const num = (n: unknown, dp = 1) =>
  typeof n === "number"
    ? n.toLocaleString("en-MY", { maximumFractionDigits: dp })
    : "—";
/** Where a request is read: its public window in the event, or the appeal page. */
const requestHref = (requestId: string, eventId: string | null) =>
  eventId ? `/events/${eventId}?request=${requestId}` : `/appeals/${requestId}`;

/**
 * One suggestion: what it proposes and why (FR-15: the reasoning is visible before deciding), with Approve and Reject
 * (each asks for a reason). Shortages and review flags only take Acknowledge. Compact is the copilot chat's form.
 */
export function SuggestionCard({
  suggestion,
  compact = false,
  orgId,
  focused = false,
  showIcon = true,
}: {
  suggestion: SuggestionData;
  compact?: boolean;
  orgId?: string;
  focused?: boolean;
  /** Off where the surrounding window already shows the icon and title. */
  showIcon?: boolean;
}) {
  // In chat the card was recorded earlier, so read its current state; on the Suggestions page the list is current.
  const live = useRecommendation(
    suggestion.id,
    compact && suggestion.status === "PENDING",
  );
  const decide = useDecideRecommendation(suggestion.id);
  const [choosing, setChoosing] = useState<"approve" | "reject" | null>(null);
  const [reason, setReason] = useState("");
  const current = { ...suggestion, ...(live.data ?? {}) };
  const { type, status } = current;
  const acknowledgeOnly = ACKNOWLEDGE_ONLY.includes(type);
  const breakdown = (current.scoreBreakdown ?? {}) as ScoreBreakdown;
  const action = (current.proposedAction ?? {}) as ProposedAction;
  const conflict =
    decide.error instanceof ApiError && decide.error.status === 409;
  const failed =
    decide.error && !conflict
      ? (decide.error instanceof ApiError && decide.error.messages[0]) ||
        "That didn't go through."
      : null;
  const candidates = breakdown.candidates ?? [];
  const tone = priorityTone(current);
  const headline = current.subject
    ? suggestionHeadline({
        type,
        proposedAction: current.proposedAction ?? {},
        subject: current.subject,
      })
    : null;
  const approveLabel = acknowledgeOnly
    ? "Acknowledge"
    : type === "VOLUNTEER_MATCH"
      ? "Approve and send offers"
      : "Approve";

  function submit() {
    if (!choosing || !reason.trim()) return;
    decide.mutate(
      { approve: choosing === "approve", reason: reason.trim() },
      { onSuccess: () => setChoosing(null) },
    );
  }

  const text = compact ? "text-[13px]" : "text-sm";

  return (
    <article
      id={`suggestion-${suggestion.id}`}
      className={cn(
        "grid scroll-mt-28 gap-3 rounded-md border bg-card text-card-foreground",
        compact ? "p-3.5" : "p-5",
        status === "PENDING" ? "border-primary/50" : "border-border",
        focused && "ring-2 ring-primary/60",
      )}
    >
      <div className="flex items-start gap-3">
        {showIcon && (
          <SuggestionIcon
            suggestion={{ type, proposedAction: current.proposedAction ?? {} }}
            tone={tone}
            className={compact ? "size-8 [&_svg]:size-4" : undefined}
          />
        )}
        <div className="grid min-w-0 flex-1 gap-1">
          <p className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] tracking-[0.14em] uppercase">
            <span className="text-primary">
              {SUGGESTION_KIND[type] ?? "Suggestion"}
              {showIcon && (
                <span className="text-muted-foreground">
                  {" "}
                  · {PRIORITY_LABEL[tone]}
                </span>
              )}
            </span>
            <span className="text-muted-foreground">
              {status !== "PENDING" && SUGGESTION_STATUS[status]}
              {!compact &&
                current.createdAt &&
                `${status !== "PENDING" ? " · " : ""}${dateTimeFormat.format(new Date(current.createdAt))}`}
            </span>
          </p>
          {showIcon && headline && (
            <p
              className={cn(
                "leading-tight font-semibold",
                compact ? "text-[14px]" : "text-[16px]",
              )}
            >
              {headline.title}
              {headline.detail && (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · {headline.detail}
                </span>
              )}
            </p>
          )}
        </div>
      </div>
      <p
        className={cn(compact ? "text-[14px]" : "text-[15px]", "leading-snug")}
      >
        {current.explanation}
      </p>

      {type === "RESOURCE_MATCH" && (
        <>
          <dl className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-muted-foreground">
            {(
              [
                ["Urgency", num(breakdown.urgency, 0)],
                ["Still needed", num(breakdown.need)],
                ["Covered", num(breakdown.covered)],
                ["Shortfall", num(breakdown.shortfall)],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex gap-1">
                <dt>{label}</dt>
                <dd className="text-foreground tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {candidates.length > 0 && (
            <div className="-mx-1 overflow-x-auto">
              <table
                className={cn(
                  "w-full min-w-[24rem] text-left",
                  compact ? "text-[12px]" : "text-[13px]",
                )}
              >
                <caption className="sr-only">
                  Stock the agent compared; chosen rows are highlighted
                </caption>
                <thead className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                  <tr>
                    <th className="px-1.5 py-1 font-normal">Stock</th>
                    <th className="px-1.5 py-1 text-right font-normal">
                      Distance km
                    </th>
                    <th className="px-1.5 py-1 text-right font-normal">
                      Drain
                    </th>
                    <th className="px-1.5 py-1 text-right font-normal">Cost</th>
                    <th className="px-1.5 py-1 text-right font-normal">
                      Quantity
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((c, i) => (
                    <tr
                      key={i}
                      className={cn(
                        "border-t border-border",
                        c.chosen && "bg-primary/10 font-medium",
                      )}
                    >
                      <td className="px-1.5 py-1.5">
                        <span className="block">
                          {c.stock_name}
                          {c.chosen && (
                            <span className="sr-only"> (chosen)</span>
                          )}
                        </span>
                        <span className="block text-[11px] text-muted-foreground">
                          {c.owner}
                        </span>
                      </td>
                      <td className="px-1.5 py-1.5 text-right tabular-nums">
                        {num(c.distance_km)}
                      </td>
                      <td className="px-1.5 py-1.5 text-right tabular-nums">
                        {typeof c.drain === "number"
                          ? `${num(c.drain * 100, 0)}%`
                          : "—"}
                      </td>
                      <td className="px-1.5 py-1.5 text-right tabular-nums">
                        {num(c.cost, 2)}
                      </td>
                      <td className="px-1.5 py-1.5 text-right tabular-nums">
                        {num(c.quantity, 3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {type === "SHORTAGE_ALERT" && (
        <div className="grid gap-2">
          {action.organizations?.length ? (
            <>
              <p className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">
                Outside this event, holding this kind of stock
              </p>
              <ul className={cn("grid gap-1", text)}>
                {action.organizations.map((o, i) => (
                  <li
                    key={o.organizationId ?? i}
                    className="flex justify-between gap-3 border-t border-border pt-1"
                  >
                    <span>{o.name}</span>
                    <span className="font-mono text-[12px] text-muted-foreground tabular-nums">
                      {num(o.available, 3)} {action.unit ?? ""} available
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className={cn(text, "text-muted-foreground")}>
              No verified organization outside the event holds this kind of
              stock.
            </p>
          )}
          {orgId && current.eventId && !compact && (
            <Link
              href={`/organizations/${orgId}/workspace/events/${current.eventId}`}
              className="inline-flex w-fit items-center gap-1 text-[13px] font-medium text-primary underline-offset-2 hover:underline"
            >
              Invite an organization to the event{" "}
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}

      {type === "VOLUNTEER_MATCH" && candidates.length > 0 && (
        <ul className={cn("grid gap-1", text)}>
          {candidates.map((v, i) => (
            <li
              key={v.membershipId ?? i}
              className="flex justify-between gap-3 border-t border-border pt-1"
            >
              <span>{v.name}</span>
              <span className="font-mono text-[12px] text-muted-foreground">
                {num(v.activeMissions, 0)} active missions
              </span>
            </li>
          ))}
        </ul>
      )}

      {type === "REVIEW_FLAG" &&
        action.kind === "DUPLICATE" &&
        action.requestIds?.length === 2 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {action.requestIds.map((id, i) => (
              <Link
                key={id}
                href={requestHref(id, current.eventId)}
                className="flex items-center justify-between gap-2 rounded-sm border border-border px-3 py-2 text-[13px] transition-colors hover:border-foreground/40"
              >
                <span>
                  <span className="block font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                    {i === 0 ? "Older request" : "Newer request"}
                  </span>
                  Open it
                </span>
                <ArrowUpRightIcon
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </Link>
            ))}
            <p className="font-mono text-[11px] text-muted-foreground sm:col-span-2">
              {action.reason === "same account"
                ? "Posted by the same account"
                : "Similar titles"}
              {typeof action.titleSimilarity === "number" &&
                ` · ${num(action.titleSimilarity * 100, 0)}% alike`}
            </p>
          </div>
        )}

      {type === "REVIEW_FLAG" && action.kind === "SUSPICIOUS_EVIDENCE" && (
        <div className="grid gap-2">
          {action.reasons?.length ? (
            <ul className={cn("list-disc pl-5", text)}>
              {action.reasons.map((r) => (
                <li key={r}>
                  {EVIDENCE_REASON[r as EvidenceReason] ?? r}
                </li>
              ))}
            </ul>
          ) : null}
          {action.missionId && (
            <Link
              href={`/missions/${action.missionId}`}
              className="inline-flex w-fit items-center gap-1 text-[13px] font-medium text-primary underline-offset-2 hover:underline"
            >
              Open the mission and its proof{" "}
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          )}
          {action.photoReview && (
            <p className="text-[12px] text-muted-foreground">
              <span className="font-medium text-foreground">
                AI reading of the photos
              </span>
              {typeof action.photoReview.confidence === "number" &&
                ` (${num(action.photoReview.confidence * 100, 0)}% sure)`}
              {action.photoReview.notes?.length
                ? `: ${action.photoReview.notes.join("; ")}`
                : ""}
              . It can be wrong; look at the photos yourself.
            </p>
          )}
          <p className="text-[12px] text-muted-foreground">
            The requester was told too. The mission stays completed; this only
            asks a person to check.
          </p>
        </div>
      )}

      {type === "REVIEW_FLAG" && action.kind === "SUSPICIOUS_APPEAL" && (
        <div className="grid gap-2">
          {action.reasons?.length ? (
            <ul className={cn("list-disc pl-5", text)}>
              {action.reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          ) : null}
          {action.requestId && (
            <Link
              href={requestHref(action.requestId, null)}
              className="inline-flex w-fit items-center gap-1 text-[13px] font-medium text-primary underline-offset-2 hover:underline"
            >
              Open the appeal{" "}
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          )}
          <p className="text-[12px] text-muted-foreground">
            Nothing is blocked or hidden; this only asks a person to look.
          </p>
        </div>
      )}

      {status === "STALE" && (
        <p className={cn(text, "text-muted-foreground")}>
          Out of date{current.staleReason ? `: ${current.staleReason}` : ""}.
          Nothing ran; the agent sends a fresh one shortly.
        </p>
      )}
      {current.decision && (
        <p className={cn(text, "text-muted-foreground")}>
          {current.decision.outcome === "APPROVED"
            ? acknowledgeOnly
              ? "Acknowledged"
              : "Approved"
            : "Rejected"}{" "}
          {dateTimeFormat.format(new Date(current.decision.decidedAt))}: “
          {current.decision.reason}”
          {current.decision.execution?.status === "FAILED" &&
            " The change didn't go through."}
        </p>
      )}
      {conflict && (
        <p className="text-[13px] text-destructive">
          Already decided, or out of date. Nothing ran; a fresh suggestion
          follows shortly.
        </p>
      )}
      {failed && <p className="text-[13px] text-destructive">{failed}</p>}

      {status === "PENDING" &&
        (choosing ? (
          <div className="grid gap-2">
            <label className="grid gap-1 text-[12px] text-muted-foreground">
              {choosing === "reject"
                ? "Why reject it?"
                : acknowledgeOnly
                  ? "What did you do about it?"
                  : "Why approve it?"}
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                maxLength={1000}
                className="text-[13px]"
                autoFocus
              />
            </label>
            {choosing === "approve" && type === "RESOURCE_MATCH" && (
              <p className="text-[12px] text-muted-foreground">
                The owners still have to accept.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                className="rounded-sm"
                disabled={!reason.trim() || decide.isPending}
                onClick={submit}
              >
                {choosing === "reject" ? "Reject" : approveLabel}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="rounded-sm"
                onClick={() => setChoosing(null)}
              >
                Back
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              className="rounded-sm"
              onClick={() => setChoosing("approve")}
            >
              {approveLabel}
            </Button>
            {!acknowledgeOnly && (
              <button
                type="button"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "rounded-sm",
                )}
                onClick={() => setChoosing("reject")}
              >
                Reject
              </button>
            )}
          </div>
        ))}
    </article>
  );
}
