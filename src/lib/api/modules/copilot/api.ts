import { api, refreshCsrfToken } from "../../client";
import { imageBody } from "../../upload";
import { getCsrfToken } from "../../csrf";
import { ApiError, unwrap } from "../../errors";
import type {
  CopilotAction,
  CopilotAttachment,
  CopilotMessage,
  CopilotThread,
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
  const url = `/api/v1/copilot/threads/${threadId}/turns`;
  const send = (token: string | null) =>
    fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        ...(token ? { "X-CSRF-Token": token } : {}),
      },
      body: JSON.stringify(body),
    });

  let response = await send(getCsrfToken() ?? (await refreshCsrfToken()));
  if (response.status === 403 && (await isCsrfFailure(response)))
    response = await send(await refreshCsrfToken());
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

function parseBlock(block: string): TurnEvent | null {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:"))
      data.push(line.slice(5).replace(/^ /, ""));
  }
  if (!data.length) return null;
  try {
    return { event, data: JSON.parse(data.join("\n")) } as TurnEvent;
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
