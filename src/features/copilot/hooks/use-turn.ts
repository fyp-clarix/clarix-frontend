"use client";

import {
  ApiError,
  copilotApi,
  queryKeys,
  type CopilotMessage,
  type CopilotPart,
  type TurnBody,
} from "@/lib/api";
import { currentPageContext } from "@/lib/page-context";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";

export type LiveTurn = {
  threadId: string | null;
  /**
   * What the user just sent, shown until the stored history catches up. `priorUserMessages` is how many USER messages
   * the history held before sending: once it holds more, the stored copy is on screen and this one hides. Counting,
   * not comparing text, so sending the same words twice in a row still shows the new one.
   */
  sent: {
    text: string;
    attachmentIds: string[];
    priorUserMessages: number;
  } | null;
  progress: string | null;
  text: string;
  cards: CopilotPart[];
  error: string | null;
};

const IDLE: LiveTurn = {
  threadId: null,
  sent: null,
  progress: null,
  text: "",
  cards: [],
  error: null,
};

/**
 * One streamed turn at a time. A turn can't be cancelled: closing the panel doesn't stop it, and the reply is in
 * the history when the panel reopens. When it ends, the stored messages are read again and the live copy cleared.
 */
export function useTurn() {
  const qc = useQueryClient();
  const [live, setLive] = useState<LiveTurn>(IDLE);
  const [running, setRunning] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [expired, setExpired] = useState<ReadonlySet<string>>(new Set());
  const busy = useRef(false);

  const run = useCallback(
    async (threadId: string, body: TurnBody) => {
      if (busy.current) return;
      busy.current = true;
      setRunning(true);
      setUnavailable(false);
      const history =
        qc.getQueryData<CopilotMessage[]>(
          queryKeys.copilot.messages(threadId),
        ) ?? [];
      setLive({
        ...IDLE,
        threadId,
        sent:
          "message" in body
            ? {
                text: body.message,
                attachmentIds: body.attachmentIds ?? [],
                priorUserMessages: history.filter((m) => m.role === "USER")
                  .length,
              }
            : null,
      });
      try {
        // What the user is looking at goes with every turn, so "this request" means the one on screen.
        const pageContext = currentPageContext();
        await copilotApi.streamTurn(
          threadId,
          pageContext ? { ...body, pageContext } : body,
          (e) => {
            setLive((l) => {
              switch (e.event) {
                case "progress":
                  return { ...l, progress: e.data.text };
                case "token":
                  return { ...l, text: l.text + e.data.text };
                case "card":
                  return { ...l, cards: [...l.cards, e.data] };
                case "error":
                  return { ...l, error: e.data.message };
                case "final":
                  return {
                    ...l,
                    progress: null,
                    text: e.data.content,
                    cards: e.data.parts ?? l.cards,
                  };
              }
            });
          },
        );
      } catch (error) {
        if (error instanceof ApiError && error.status === 503)
          setUnavailable(true);
        else if (
          error instanceof ApiError &&
          error.status === 409 &&
          "action" in body
        )
          setExpired((s) => new Set(s).add(body.action.id));
        else
          setLive((l) => ({
            ...l,
            error:
              error instanceof Error
                ? error.message
                : "That didn't go through.",
          }));
      } finally {
        await Promise.all([
          qc.invalidateQueries({
            queryKey: queryKeys.copilot.messages(threadId),
          }),
          qc.invalidateQueries({ queryKey: queryKeys.copilot.threads() }),
          "action" in body &&
            qc.invalidateQueries({
              queryKey: queryKeys.copilot.action(body.action.id),
            }),
        ]);
        setLive((l) =>
          l.error ? { ...IDLE, threadId, error: l.error } : IDLE,
        );
        setRunning(false);
        busy.current = false;
      }
    },
    [qc],
  );

  const reset = useCallback(() => {
    setLive(IDLE);
    setUnavailable(false);
  }, []);

  return { live, running, unavailable, expired, run, reset };
}
