"use client";

import { useCallback, useState } from "react";
import { forgetChat, keepChat, keptChat } from "../lib/current-chat";

/**
 * The chat the desk shows, and when it carries on or starts afresh:
 *
 * - carried on: closing and reopening the desk, moving between pages, reloading the page;
 * - a new chat: a fresh sign-in, another account, a new tab or visit, "New chat" (also when nothing was said in it),
 *   a chat left alone for half an hour, or one that no longer exists.
 *
 * `null` is a new chat: nothing exists on the server until the first message.
 */
export function useCurrentChat(accountId: string) {
  const [threadId, setThreadId] = useState<string | null>(() =>
    keptChat(accountId),
  );

  /** Shows this chat (an earlier one, or the one just created) and carries on with it from here. */
  const show = useCallback(
    (id: string) => {
      setThreadId(id);
      keepChat(accountId, id);
    },
    [accountId],
  );

  const startNew = useCallback(() => {
    setThreadId(null);
    forgetChat();
  }, []);

  /** Something happened in the chat (a message, an answer, the desk closing): it stays current for another while. */
  const touch = useCallback(() => {
    if (threadId) keepChat(accountId, threadId);
  }, [accountId, threadId]);

  /** On opening the desk: a chat left alone too long gives way to a new one. True when it did. */
  const resume = useCallback(() => {
    if (!threadId || keptChat(accountId) === threadId) return false;
    setThreadId(null);
    forgetChat();
    return true;
  }, [accountId, threadId]);

  return { threadId, show, startNew, touch, resume };
}
