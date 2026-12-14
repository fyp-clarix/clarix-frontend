import type { paths } from "../../schema";
import type { Json } from "../../types";
import type { RecommendationStatus, RecommendationType } from "../agent/types";

type ThreadList = Json<
  paths["/api/v1/copilot/threads"]["get"]["responses"][200]
>;
type MessageList = Json<
  paths["/api/v1/copilot/threads/{threadId}/messages"]["get"]["responses"][200]
>;
type RawMessage = MessageList["items"][number];

export type CopilotThread = ThreadList["items"][number];
export type CopilotAction = Json<
  paths["/api/v1/copilot/actions/{actionId}"]["get"]["responses"][200]
>;
export type CopilotAttachment = Json<
  paths["/api/v1/copilot/threads/{threadId}/attachments"]["post"]["responses"][201]
>;

// OpenAPI leaves message parts untyped; their shapes come from the agents service
// (clarix-agents graphs/copilot/graph.py, tools/suggestions.py) and the backend's copilot.service.ts. Keep them in step.

export type ActionSummary = {
  title: string;
  fields: { label: string; value: string }[];
  warning?: string;
};
/** A change the copilot prepared; nothing happens until the user confirms it. */
export type ActionPart = {
  type: "action";
  actionId: string;
  summary: ActionSummary;
};
/** The user's answer to a card, stored on their "Confirmed" or "Cancelled" message. */
export type ActionAnswerPart = {
  type: "action-answer";
  actionId: string;
  decision: "confirm" | "cancel";
};
export type AttachmentPart = { type: "attachment"; attachmentId: string };
/** A suggestion recorded by an agent, decided with the REST approve and reject routes. */
export type RecommendationPart = {
  type: "recommendation";
  recommendationId: string;
  recommendationType: RecommendationType;
  status: RecommendationStatus;
  explanation: string;
  proposedAction: Record<string, unknown> | null;
  scoreBreakdown: Record<string, unknown> | null;
  eventId: string | null;
  itemId: string | null;
};
export type CopilotPart =
  ActionPart | ActionAnswerPart | AttachmentPart | RecommendationPart;

export type CopilotMessage = Omit<RawMessage, "parts"> & {
  parts: CopilotPart[];
};

type TurnRequest = NonNullable<
  paths["/api/v1/copilot/threads/{threadId}/turns"]["post"]["requestBody"]
>["content"]["application/json"];
/** The page the user is on when they send a turn: a pointer for the copilot, never an authority (2026-12-14). */
export type PageContext = NonNullable<TurnRequest["pageContext"]>;
export type PageEntity = NonNullable<PageContext["entities"]>[number];

export type TurnBody = { pageContext?: PageContext } & (
  | { message: string; attachmentIds?: string[] }
  | { action: { id: string; decision: "confirm" | "cancel" } }
);

/** One event of a turn's stream. */
export type TurnEvent =
  | { event: "progress"; data: { text: string } }
  | { event: "token"; data: { text: string } }
  | { event: "card"; data: CopilotPart }
  | { event: "final"; data: { content: string; parts: CopilotPart[] | null } }
  | { event: "error"; data: { message: string } };
