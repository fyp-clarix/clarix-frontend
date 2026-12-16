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

// Proactive nudges (2026-12-16). Hand-typed from the wire contract shared with the backend and the agents service.

/** A work form on screen: its name, its field names and which are filled. Never the values. */
export type ScreenForm = { name: string; fields: string[]; filled: string[] };
/** The page context plus what is open on it. */
export type ScreenContext = PageContext & {
  dialog?: string;
  form?: ScreenForm;
};

export type SignalTrigger = "view" | "dialog" | "form" | "live" | "done";
/** What just changed on screen, sent so Sirius can decide whether to offer help. */
export type Signal = {
  trigger: SignalTrigger;
  pageContext: ScreenContext;
  live?: { resource: string; id: string };
  doneKind?: string;
  /** Keys of nudges the user waved away; never offered again. */
  muted: string[];
};

/** Something Sirius does on the screen itself, without calling the server. */
export type ScreenAction =
  | { do: "navigate"; href: string }
  | { do: "open-dialog"; dialog: string; params?: Record<string, unknown> };

export type NudgeProposal =
  | { type: "server"; steps: number }
  | { type: "fill"; form: string }
  | { type: "screen"; action: ScreenAction };

/** One short offer of help. Nothing happens until the user accepts it. */
export type Nudge = {
  id: string;
  kind: string;
  /** `kind:subject`, what a dismissal mutes. */
  key: string;
  ask: string;
  accept: string;
  fields: { label: string; value: string }[];
  warning?: string;
  proposal: NudgeProposal;
};

export type NudgeAnswer =
  | { decision: "decline" }
  | {
      decision: "accept";
      form?: { name: string; values: Record<string, unknown> };
    };

export type NudgeLink = { label: string; href: string };
/** One event of an accepted nudge's stream. */
export type NudgeEvent =
  | { event: "progress"; data: { text: string } }
  | {
      event: "fill";
      data: { form: string; values: Record<string, unknown>; note?: string };
    }
  | {
      event: "done";
      data: { text: string; links?: NudgeLink[]; kind?: string };
    }
  | { event: "error"; data: { message: string } };
