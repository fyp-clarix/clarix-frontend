"use client";

import { useSuggestionRefresh } from "../../hooks/use-suggestion-refresh";
import { useRecommendations } from "../../queries";
import { SuggestionCard } from "./suggestion-card";

/**
 * Missions page: the volunteers an agent suggests for the contributing organization's missions with nobody yet.
 * Approving sends the offers (the volunteers still accept or decline); rejecting sends nothing. Hidden when none wait.
 */
export function VolunteerSuggestions({ orgId }: { orgId: string }) {
  useSuggestionRefresh();
  const list = useRecommendations({ status: "PENDING", pageSize: 50 });
  const items = (list.data?.items ?? []).filter((r) => r.type === "VOLUNTEER_MATCH");
  if (!items.length) return null;

  return (
    <section aria-labelledby="volunteer-suggestions-heading" className="grid gap-3">
      <h2 id="volunteer-suggestions-heading" className="font-heading text-2xl leading-none font-extrabold text-foreground uppercase">
        Suggested volunteers
      </h2>
      <ul className="grid gap-3 lg:grid-cols-2">
        {items.map((r) => (
          <li key={r.id}>
            <SuggestionCard suggestion={r} orgId={orgId} />
          </li>
        ))}
      </ul>
    </section>
  );
}
