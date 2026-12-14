"use client";

import { Pager } from "@/components/table/pager";
import { useNow } from "@/hooks/use-now";
import type { Recommendation, ScoreBreakdown } from "@/lib/api";
import { plural } from "@/lib/quantity";
import { useState } from "react";
import { useSuggestionRefresh } from "../../hooks/use-suggestion-refresh";
import { suggestionHeadline } from "../../lib/priority";
import { useRecommendations } from "../../queries";
import { SuggestionDialog } from "./suggestion-dialog";
import { SuggestionRow } from "./suggestion-row";

const PAGE = 5;

/** "3 volunteers · Flood relief" — who is suggested, by count, and where. */
function subtitle(r: Recommendation) {
  const count =
    ((r.scoreBreakdown ?? {}) as ScoreBreakdown).candidates?.length ?? 0;
  const { detail } = suggestionHeadline(r);
  return [count ? plural(count, "volunteer") : null, detail]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Missions page: the volunteers an agent suggests for the contributing organization's missions with nobody yet, one
 * line each, five to a page. A line opens the full card, where approving sends the offers (the volunteers still accept
 * or decline) and rejecting sends nothing. Hidden when none wait.
 */
export function VolunteerSuggestions({ orgId }: { orgId: string }) {
  useSuggestionRefresh();
  const now = useNow();
  const list = useRecommendations({ status: "PENDING", pageSize: 50 });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Recommendation | null>(null);
  const items = (list.data?.items ?? []).filter(
    (r) => r.type === "VOLUNTEER_MATCH",
  );
  // Re-read the opened one so its decision shows in the window; keep it while open even once it leaves the list.
  const current = open ? (items.find((r) => r.id === open.id) ?? open) : null;
  if (!items.length && !current) return null;

  const pages = Math.max(1, Math.ceil(items.length / PAGE));
  const shownPage = Math.min(page, pages);
  const shown = items.slice((shownPage - 1) * PAGE, shownPage * PAGE);

  return (
    <section
      aria-labelledby="volunteer-suggestions-heading"
      className="grid gap-3"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2
          id="volunteer-suggestions-heading"
          className="font-heading text-2xl leading-none font-extrabold text-foreground uppercase"
        >
          Suggested volunteers
        </h2>
        <span className="font-mono text-xs text-muted-foreground">
          {plural(items.length, "suggestion")} waiting
        </span>
      </div>
      <ul className="grid gap-2">
        {shown.map((r) => (
          <li key={r.id}>
            <SuggestionRow
              suggestion={r}
              now={now}
              subtitle={subtitle(r)}
              onOpen={() => setOpen(r)}
            />
          </li>
        ))}
      </ul>
      {items.length > PAGE && (
        <Pager
          page={shownPage}
          pageSize={PAGE}
          total={items.length}
          onPage={setPage}
        />
      )}
      <SuggestionDialog
        suggestion={current}
        orgId={orgId}
        onClose={() => setOpen(null)}
      />
    </section>
  );
}
