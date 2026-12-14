"use client";

import type { BriefingFacts } from "@/lib/api";
import { dateTimeFormat } from "@/lib/format";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { SparklesIcon } from "lucide-react";
import { useState } from "react";
import { useEventBriefing } from "../../queries";

const n = (v: unknown) =>
  typeof v === "number"
    ? v.toLocaleString("en-MY", { maximumFractionDigits: 1 })
    : "—";

/**
 * The event briefing (FR-13), behind a "View AI briefing" button so it takes no room on the page: a window with a few
 * sentences on how the event stands and the figures they were written from. Refreshed hourly by an agent when the
 * figures change; nothing shows before the first one.
 */
export function BriefingCard({ eventId }: { eventId: string }) {
  const briefing = useEventBriefing(eventId);
  const [open, setOpen] = useState(false);
  if (!briefing.data) return null;
  const { summary, writtenBy, createdAt } = briefing.data;
  const facts = briefing.data.facts as BriefingFacts;
  const missions = facts.missions ? Object.entries(facts.missions) : [];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="inline-flex h-10 w-fit items-center gap-2 rounded-sm border border-primary/50 bg-primary/8 px-4 text-sm font-medium text-primary transition-colors hover:bg-primary/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <SparklesIcon className="size-4" aria-hidden="true" />
        View AI briefing
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-3rem)] gap-4 overflow-y-auto rounded-md p-6 sm:max-w-xl">
          <div className="grid gap-1">
            <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-primary uppercase">
              <SparklesIcon className="size-3.5" aria-hidden="true" />
              AI briefing · {dateTimeFormat.format(new Date(createdAt))}
            </p>
            <DialogTitle className="font-heading text-3xl leading-none font-extrabold uppercase">
              How the event stands
            </DialogTitle>
          </div>
          <p className="text-[15px] leading-relaxed">{summary}</p>
          <div className="grid gap-3 border-t border-border pt-3">
            <p className="text-[12px] text-muted-foreground">
              {writtenBy === "MODEL"
                ? "Written by the assistant from these figures:"
                : "Generated from these figures:"}
            </p>
            <dl className="grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
              <div>
                <dt className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">
                  Open requests
                </dt>
                <dd className="tabular-nums">{n(facts.openRequests)}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">
                  Suggestions waiting
                </dt>
                <dd className="tabular-nums">{n(facts.pendingSuggestions)}</dd>
              </div>
              {facts.mostUrgent?.length ? (
                <div>
                  <dt className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">
                    Most urgent
                  </dt>
                  {facts.mostUrgent.map((m, i) => (
                    <dd key={i}>
                      {m.title}{" "}
                      <span className="font-mono text-muted-foreground tabular-nums">
                        {n(m.score)}
                      </span>
                    </dd>
                  ))}
                </div>
              ) : null}
              {facts.coverage?.length ? (
                <div>
                  <dt className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">
                    Covered so far
                  </dt>
                  {facts.coverage.map((c, i) => (
                    <dd key={i}>
                      {c.category}:{" "}
                      <span className="tabular-nums">{n(c.covered)}</span> of{" "}
                      <span className="tabular-nums">{n(c.needed)}</span>{" "}
                      {c.unit}
                    </dd>
                  ))}
                </div>
              ) : null}
              {facts.shortages?.length ? (
                <div>
                  <dt className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">
                    Shortages
                  </dt>
                  {facts.shortages.map((s, i) => (
                    <dd key={i}>
                      {s.item}:{" "}
                      <span className="tabular-nums">{n(s.shortfall)}</span>{" "}
                      {s.unit} short
                    </dd>
                  ))}
                </div>
              ) : null}
              {missions.length > 0 && (
                <div>
                  <dt className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">
                    Missions
                  </dt>
                  <dd>
                    {missions
                      .map(
                        ([k, v]) =>
                          `${k.toLowerCase().replaceAll("_", " ")} ${v}`,
                      )
                      .join(" · ")}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
