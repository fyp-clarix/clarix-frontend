import { api, refreshCsrfToken } from "../../client";
import { imageBody } from "../../upload";
import { getCsrfToken } from "../../csrf";
import { ApiError, unwrap } from "../../errors";
import type {
  CopilotAction,
  CopilotAttachment,
  CopilotMessage,
  CopilotThread,
  Nudge,
  NudgeAnswer,
  NudgeEvent,
  Signal,
  TurnBody,
  TurnEvent,
} from "./types";

// CopilotModule: CopilotController (/copilot) for the signed-in user's own conversations, and the
// recommendation routes a suggestion card in chat calls directly. The copilot-only routes (threads/{id}/actions,
// actions/{id}/execute and /result) take a delegated token and are never called from here.

export async function listThreads(): Promise<CopilotThread[]> {
  return unwrap(await api.GET("/api/v1/copilot/threads")).items;
}

export async function createThread(): Promise<CopilotThread> {
  return unwrap(await api.POST("/api/v1/copilot/threads", { body: {} }));
}

/** Oldest first. */
export async function listMessages(
  threadId: string,
): Promise<CopilotMessage[]> {
  const page = unwrap(
    await api.GET("/api/v1/copilot/threads/{threadId}/messages", {
      params: { path: { threadId } },
    }),
  );
  return page.items.map((m) => ({
    ...m,
    parts: (m.parts ?? []) as unknown as CopilotMessage["parts"],
  }));
}

export async function getAction(actionId: string): Promise<CopilotAction> {
  return unwrap(
    await api.GET("/api/v1/copilot/actions/{actionId}", {
      params: { path: { actionId } },
    }),
  );
}

/** The backend strips the image's metadata and keeps it private to its owner. */
export async function uploadAttachment(
  threadId: string,
  file: File,
): Promise<CopilotAttachment> {
  return unwrap(
    await api.POST("/api/v1/copilot/threads/{threadId}/attachments", {
      params: { path: { threadId } },
      ...imageBody(file),
    }),
  );
}

/** Owner only, `private, no-store`; works as an <img src> because the session cookie goes with it. */
export const attachmentUrl = (attachmentId: string) =>
  `/api/v1/copilot/attachments/${attachmentId}`;

/**
 * Runs one turn. The answer is a server-sent event stream on a POST, so it is read with fetch and the body
 * reader (EventSource can't POST). Resolves when the stream ends; throws ApiError for a non-2xx answer
 * (409 card already answered or expired, 503 copilot not available).
 */
export async function streamTurn(
  threadId: string,
  body: TurnBody,
  onEvent: (e: TurnEvent) => void,
): Promise<void> {
  await postForStream(`/api/v1/copilot/threads/${threadId}/turns`, body, (e) =>
    onEvent(e as TurnEvent),
  );
}

/**
 * Tells Sirius what just changed on screen. Answers with one nudge or none. Throws ApiError: 503 when the copilot is
 * not available, 429 when signals come too fast.
 */
export async function sendSignal(signal: Signal): Promise<Nudge | null> {
  const { nudge } = unwrap(
    await api.POST("/api/v1/copilot/signals", { body: signal }),
  ) as { nudge: Nudge | null };
  return nudge;
}

/** Turns a nudge down. One that already expired (409) counts as turned down. */
export async function declineNudge(nudgeId: string): Promise<void> {
  const { error, response } = await api.POST(
    "/api/v1/copilot/nudges/{nudgeId}/answer",
    { params: { path: { nudgeId } }, body: { decision: "decline" } },
  );
  if (error && response.status !== 409) throw new ApiError(response.status, []);
}

/**
 * Accepts a nudge: the user's approval. The outcome streams back like a turn. Throws ApiError (409 the nudge expired
 * or was already answered, 503 copilot not available).
 */
export async function acceptNudge(
  nudgeId: string,
  form: { name: string; values: Record<string, unknown> } | undefined,
  onEvent: (e: NudgeEvent) => void,
): Promise<void> {
  const body: NudgeAnswer = form
    ? { decision: "accept", form }
    : { decision: "accept" };
  await postForStream(`/api/v1/copilot/nudges/${nudgeId}/answer`, body, (e) =>
    onEvent(e as NudgeEvent),
  );
}

type StreamEvent = { event: string; data: unknown };

function postJson(url: string, body: unknown, accept = "application/json") {
  const send = (token: string | null) =>
    fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        Accept: accept,
        ...(token ? { "X-CSRF-Token": token } : {}),
      },
      body: JSON.stringify(body),
    });
  return (async () => {
    let response = await send(getCsrfToken() ?? (await refreshCsrfToken()));
    if (response.status === 403 && (await isCsrfFailure(response)))
      response = await send(await refreshCsrfToken());
    return response;
  })();
}

/** POSTs and reads the server-sent events of the answer, one call per event, until the stream ends. */
async function postForStream(
  url: string,
  body: unknown,
  onEvent: (e: StreamEvent) => void,
): Promise<void> {
  const response = await postJson(url, body, "text/event-stream");
  if (!response.ok || !response.body)
    throw new ApiError(response.status, await messagesOf(response));

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value.replace(/\r\n/g, "\n");
    let end: number;
    while ((end = buffer.indexOf("\n\n")) >= 0) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const parsed = parseBlock(block);
      if (parsed) onEvent(parsed);
    }
  }
  const last = parseBlock(buffer);
  if (last) onEvent(last);
}

function parseBlock(block: string): StreamEvent | null {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:"))
      data.push(line.slice(5).replace(/^ /, ""));
  }
  if (!data.length) return null;
  try {
    return { event, data: JSON.parse(data.join("\n")) as unknown };
  } catch {
    return null;
  }
}

async function isCsrfFailure(response: Response): Promise<boolean> {
  try {
    return (
      ((await response.clone().json()) as { message?: unknown }).message ===
      "Invalid CSRF token"
    );
  } catch {
    return false;
  }
}

async function messagesOf(response: Response): Promise<string[]> {
  try {
    const message = ((await response.json()) as { message?: unknown }).message;
    return Array.isArray(message)
      ? message.map(String)
      : typeof message === "string"
        ? [message]
        : [];
  } catch {
    return [];
  }
}
