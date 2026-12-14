"use client";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, type UrgencyBreakdown, type UrgencyScore } from "@/lib/api";
import { dateTimeFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { UserRoundPenIcon } from "lucide-react";
import { useState } from "react";
import { BREAKDOWN_PARTS, URGENCY_LABEL, urgencyTone } from "../../lib/urgency";
import { useEventUrgency, useOverrideUrgency } from "../../queries";

const TONE = {
  high: "border-destructive/50 bg-destructive/12 text-destructive",
  mid: "border-amber-600/45 bg-amber-500/14 text-amber-800 dark:text-amber-300",
  low: "border-border bg-muted text-muted-foreground",
} as const;

/** The score as a small pill: red from 70, amber from 40. */
export function UrgencyBadge({
  score,
  className,
}: {
  score: number;
  className?: string;
}) {
  const tone = urgencyTone(score);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
        TONE[tone],
        className,
      )}
    >
      {Math.round(score)}
      <span className="font-normal tracking-wide uppercase">
        {URGENCY_LABEL[tone]}
      </span>
    </span>
  );
}

/** A request's urgency in a list row, read from its event's urgency list (one shared request per event). */
export function RequestUrgencyBadge({
  eventId,
  requestId,
}: {
  eventId: string | null | undefined;
  requestId: string;
}) {
  const urgency = useEventUrgency(eventId);
  const entry = urgency.data?.find((u) => u.requestId === requestId);
  if (!entry) return null;
  return (
    <span title={entry.explanation}>
      <UrgencyBadge score={entry.score} />
    </span>
  );
}

/**
 * The badge as a button opening the reasoning: the parts of the score, flags and the explanation. Those allowed (the
 * event lead's lead coordinators; the system admin for appeals) can override the score with a reason, or clear it.
 */
export function UrgencyPopover({
  entry,
  canOverride,
}: {
  entry: UrgencyScore;
  canOverride: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [score, setScore] = useState("");
  const [reason, setReason] = useState("");
  const override = useOverrideUrgency();
  const breakdown = entry.breakdown as UrgencyBreakdown;
  const overridden = entry.overrideScore !== null;
  const value = Number(score);
  const valid =
    score.trim() !== "" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100 &&
    reason.trim().length > 0;
  const error =
    override.error instanceof ApiError
      ? override.error.status === 403
        ? "You can't change this one's urgency."
        : override.error.status === 409
          ? "It has no urgency score yet."
          : override.error.messages[0] || "That didn't go through."
      : null;

  function save() {
    if (!valid) return;
    override.mutate(
      {
        requestId: entry.requestId,
        body: { score: value, reason: reason.trim() },
      },
      {
        onSuccess: () => {
          setEditing(false);
          setReason("");
        },
      },
    );
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setEditing(false);
      }}
    >
      <PopoverTrigger
        aria-label={`Urgency ${Math.round(entry.score)} of 100: see why`}
        className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <UrgencyBadge score={entry.score} />
      </PopoverTrigger>
      <PopoverContent align="start" className="grid w-80 gap-3 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-mono text-[10.5px] tracking-[0.14em] text-muted-foreground uppercase">
            Urgency
          </p>
          <p className="font-heading text-2xl leading-none font-extrabold tabular-nums">
            {Math.round(entry.score)}
          </p>
        </div>
        {overridden && (
          <p className="flex gap-2 rounded-sm bg-muted px-2.5 py-2 text-[12px]">
            <UserRoundPenIcon
              className="mt-0.5 size-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>
              Set by a person
              {entry.overrideReason ? `: “${entry.overrideReason}”` : ""}. The
              agent&apos;s score is {Math.round(entry.agentScore)}.
            </span>
          </p>
        )}
        <dl className="grid gap-1 text-[12px]">
          {BREAKDOWN_PARTS.map(([key, label]) => {
            const points = breakdown[key];
            if (typeof points !== "number") return null;
            return (
              <div
                key={key}
                className="grid grid-cols-[7rem_minmax(0,1fr)_2rem] items-center gap-2"
              >
                <dt className="text-muted-foreground">{label}</dt>
                <dd
                  className="h-1.5 overflow-hidden rounded-full bg-muted"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${Math.min(100, points * 4)}%` }}
                  />
                </dd>
                <dd className="text-right font-mono tabular-nums">
                  {Math.round(points)}
                </dd>
              </div>
            );
          })}
        </dl>
        {breakdown.flags?.length ? (
          <ul className="flex flex-wrap gap-1">
            {breakdown.flags.map((f) => (
              <li
                key={f}
                className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground"
              >
                {f}
              </li>
            ))}
          </ul>
        ) : null}
        <p className="text-[13px] leading-snug">{entry.explanation}</p>
        <p className="font-mono text-[10.5px] text-muted-foreground">
          Scored {dateTimeFormat.format(new Date(entry.assessedAt))}
        </p>

        {canOverride &&
          (editing ? (
            <div className="grid gap-2 border-t border-border pt-3">
              <label className="grid gap-1 text-[12px] text-muted-foreground">
                Urgency to use (0–100)
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  inputMode="numeric"
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  className="h-8 text-[13px]"
                  autoFocus
                />
              </label>
              <label className="grid gap-1 text-[12px] text-muted-foreground">
                Reason
                <Textarea
                  rows={2}
                  maxLength={1000}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="text-[13px]"
                />
              </label>
              {error && <p className="text-[12px] text-destructive">{error}</p>}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="rounded-sm"
                  disabled={!valid || override.isPending}
                  onClick={save}
                >
                  Save override
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-sm"
                  onClick={() => setEditing(false)}
                >
                  Back
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <Button
                size="sm"
                variant="outline"
                className="rounded-sm"
                onClick={() => {
                  setScore(String(Math.round(entry.score)));
                  setEditing(true);
                }}
              >
                Override
              </Button>
              {overridden && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-sm"
                  disabled={override.isPending}
                  onClick={() =>
                    override.mutate({ requestId: entry.requestId, body: null })
                  }
                >
                  Clear override
                </Button>
              )}
              {error && (
                <p className="w-full text-[12px] text-destructive">{error}</p>
              )}
            </div>
          ))}
      </PopoverContent>
    </Popover>
  );
}
