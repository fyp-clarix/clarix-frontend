// Which chat with Sirius is the current one. Kept for this browser tab only (it ends with the tab), so a new visit
// starts a new chat, and the earlier ones wait under "Earlier chats".

const KEY = "clarix.sirius.chat";
/** A chat left alone this long is over: opening Sirius again starts a new one. */
export const IDLE_FOR = 30 * 60_000;

type Kept = { accountId: string; threadId: string; at: number };

function read(): Kept | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Kept;
    return kept &&
      typeof kept.accountId === "string" &&
      typeof kept.threadId === "string" &&
      typeof kept.at === "number"
      ? kept
      : null;
  } catch {
    return null;
  }
}

/** The chat to carry on with: this account's, and used within the last half hour. Otherwise none (a new chat). */
export function keptChat(
  accountId: string,
  now: number = Date.now(),
): string | null {
  const kept = read();
  return kept && kept.accountId === accountId && now - kept.at < IDLE_FOR
    ? kept.threadId
    : null;
}

/** Marks this chat as the current one, used just now. */
export function keepChat(
  accountId: string,
  threadId: string,
  now: number = Date.now(),
) {
  try {
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ accountId, threadId, at: now } satisfies Kept),
    );
  } catch {
    // Storage is off or full: the chat simply isn't carried over a reload.
  }
}

/** A new chat was started, or the user signed out: nothing to carry on with. */
export function forgetChat() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
