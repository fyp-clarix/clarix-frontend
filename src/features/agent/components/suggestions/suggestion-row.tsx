"use client";

import type { Recommendation } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SUGGESTION_KIND } from "../../constants";
import {
  PRIORITY_LABEL,
  priorityScore,
  priorityTone,
  suggestionHeadline,
} from "../../lib/priority";
import { SuggestionIcon, TONE_BAR } from "./suggestion-icon";

/**
 * One pending suggestion on a single line: its kind's icon, a short title, its priority's colour and how long it has
 * waited. Clicking opens the full card (see SuggestionDialog). `subtitle` replaces the default "kind · detail" line.
 */
export function SuggestionRow({
  suggestion: r,
  now,
  onOpen,
  subtitle,
}: {
  suggestion: Recommendation;
  now: number;
  onOpen: () => void;
  subtitle?: string;
}) {
  const tone = priorityTone(r);
  const { title, detail } = suggestionHeadline(r);
  const { score, scored } = priorityScore(r);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="group relative flex w-full items-center gap-3 overflow-hidden rounded-sm border border-border bg-background py-2.5 pr-3 pl-4 text-left transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span
        className={cn("absolute inset-y-0 left-0 w-1", TONE_BAR[tone])}
        aria-hidden="true"
      />
      <SuggestionIcon suggestion={r} tone={tone} />
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="truncate text-[14px] font-semibold">{title}</span>
        <span className="truncate text-[12px] text-muted-foreground">
          {subtitle ??
            `${SUGGESTION_KIND[r.type] ?? "Suggestion"}${detail ? ` · ${detail}` : ""}`}
        </span>
      </span>
      <span className="grid shrink-0 justify-items-end gap-0.5">
        <span className="font-mono text-[10.5px] tracking-wide uppercase">
          <span className="sr-only">{PRIORITY_LABEL[tone]}, </span>
          {scored
            ? `Urgency ${Math.round(score)}`
            : PRIORITY_LABEL[tone].split(" ")[0]}
        </span>
        <span className="font-mono text-[10.5px] text-muted-foreground">
          {now ? timeAgo(r.createdAt, now) : ""}
        </span>
      </span>
    </button>
  );
}
