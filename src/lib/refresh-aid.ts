import { queryKeys } from "@/lib/api";
import type { QueryClient } from "@tanstack/react-query";

/**
 * Everything one aid change can move (2026-12-14): a proposal, an acceptance, a cancelled or completed mission, a
 * volunteer's answer, new stock or a changed request item shift item progress, event stock, allocation boards,
 * missions, agent suggestions and the agent's history, urgency, briefings and reports together. Refreshing only some of them left screens
 * disagreeing (a cancelled mission still counted on the board, a suggestion for it still waiting), so every aid action
 * refreshes the lot. Only queries on screen fetch again; the rest are marked stale.
 */
export const AID_KEYS: readonly (readonly unknown[])[] = [
  queryKeys.request.all,
  queryKeys.event.all,
  ["eventAssignment"],
  queryKeys.mission.all,
  queryKeys.volunteer.all,
  ["inventory"],
  queryKeys.recommendation.all,
  queryKeys.agentAction.all,
  queryKeys.urgency.all,
  queryKeys.briefing.all,
  queryKeys.report.all,
];

export const refreshAid = (client: QueryClient) =>
  Promise.all(
    AID_KEYS.map((queryKey) => client.invalidateQueries({ queryKey })),
  );
