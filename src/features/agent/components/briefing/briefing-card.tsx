"use client";

import type { BriefingFacts } from "@/lib/api";
import { dateTimeFormat } from "@/lib/format";
import { ChevronDownIcon, SparklesIcon } from "lucide-react";
import { useEventBriefing } from "../../queries";

const n = (v: unknown) => (typeof v === "number" ? v.toLocaleString("en-MY", { maximumFractionDigits: 1 }) : "—");

/**
 * The event briefing (FR-13): a few sentences on how the event stands, with the figures it was written from folded
 * underneath. Refreshed hourly by an agent when the figures change; nothing shows before the first one.
 */
export function BriefingCard({ eventId }: { eventId: string }) {
  const briefing = useEventBriefing(eventId);
  if (!briefing.data) return null;
  const { summary, writtenBy, createdAt } = briefing.data;
  const facts = briefing.data.facts as BriefingFacts;
  const missions = facts.missions ? Object.entries(facts.missions) : [];

  return (
    <section aria-labelledby="briefing-heading" className="grid gap-3 rounded-md border border-border bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="briefing-heading" className="flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-primary uppercase">
          <SparklesIcon className="size-3.5" aria-hidden="true" />
          Briefing
        </h2>
        <span className="font-mono text-[11px] text-muted-foreground">{dateTimeFormat.format(new Date(createdAt))}</span>
      </div>
      <p className="max-w-prose text-[15px] leading-relaxed">{summary}</p>
      <details className="group">
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground">
          {writtenBy === "MODEL" ? "Written by the assistant from these figures" : "Generated from these figures"}
          <ChevronDownIcon className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <dl className="mt-3 grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
          <div>
            <dt className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">Open requests</dt>
            <dd className="tabular-nums">{n(facts.openRequests)}</dd>
          </div>
          <div>
            <dt className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">Suggestions waiting</dt>
            <dd className="tabular-nums">{n(facts.pendingSuggestions)}</dd>
          </div>
          {facts.mostUrgent?.length ? (
            <div>
              <dt className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">Most urgent</dt>
              {facts.mostUrgent.map((m, i) => (
                <dd key={i}>
                  {m.title} <span className="font-mono text-muted-foreground tabular-nums">{n(m.score)}</span>
                </dd>
              ))}
            </div>
          ) : null}
          {facts.coverage?.length ? (
            <div>
              <dt className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">Covered so far</dt>
              {facts.coverage.map((c, i) => (
                <dd key={i}>
                  {c.category}: <span className="tabular-nums">{n(c.covered)}</span> of <span className="tabular-nums">{n(c.needed)}</span> {c.unit}
                </dd>
              ))}
            </div>
          ) : null}
          {facts.shortages?.length ? (
            <div>
              <dt className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">Shortages</dt>
              {facts.shortages.map((s, i) => (
                <dd key={i}>
                  {s.item}: <span className="tabular-nums">{n(s.shortfall)}</span> {s.unit} short
                </dd>
              ))}
            </div>
          ) : null}
          {missions.length > 0 && (
            <div>
              <dt className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">Missions</dt>
              <dd>{missions.map(([k, v]) => `${k.toLowerCase().replaceAll("_", " ")} ${v}`).join(" · ")}</dd>
            </div>
          )}
        </dl>
      </details>
    </section>
  );
}
