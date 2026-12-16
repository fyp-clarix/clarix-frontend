"use client";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { useHydrated } from "@/hooks/use-hydrated";
import { copilotApi, queryKeys } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCurrentChat } from "../hooks/use-current-chat";
import { useDeskHeight } from "../hooks/use-desk-height";
import { useNudge } from "../hooks/use-nudge";
import { useSignals } from "../hooks/use-signals";
import { useTurn } from "../hooks/use-turn";
import { forgetChat } from "../lib/current-chat";
import { beQuiet, isQuiet, speakAgain } from "../lib/muted";
import { useThreads } from "../queries";
import { Composer } from "./composer";
import { DeskHeader } from "./desk-header";
import { Conversation } from "./conversation";
import { NudgeBubble } from "./nudge-bubble";
import { SiriusCat, type CatPose } from "./sirius-cat";
import { ThreadList } from "./thread-list";

/** The landing page has its own world; the copilot starts once you are inside. */
const HIDDEN_ON = new Set(["/"]);

/**
 * The copilot, Sirius: a cat spying over the page's bottom-right edge. It watches what the user is doing and, when it
 * can help, pops up with one short question (a nudge). Clicking the cat slides its desk up: the chat. It all sits in
 * its own layer above dialogs and menus, so it can be seen and used while one is open.
 */
export function OpsDesk() {
  const { account, isLoading } = useAuth();
  const hydrated = useHydrated();
  const pathname = usePathname();
  // Signed out (not merely still loading): the next sign-in starts with a new chat.
  useEffect(() => {
    if (hydrated && !isLoading && !account) forgetChat();
  }, [hydrated, isLoading, account]);
  if (!hydrated || !account || HIDDEN_ON.has(pathname)) return null;
  return createPortal(
    <Desk key={account.id} accountId={account.id} />,
    document.body,
  );
}

function Desk({ accountId }: { accountId: string }) {
  const { height, lift } = useDeskHeight();
  const reduced = useReducedMotion();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [view, setView] = useState<"chat" | "list">("chat");
  const [now, setNow] = useState(0);
  const threads = useThreads(open);
  const turn = useTurn();
  const creating = useRef<Promise<string> | null>(null);
  const cat = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);

  // Sirius watches the screen and offers help. It stays out of the way while the chat is open.
  const signals = useRef<(kind: string) => void>(() => {});
  const nudge = useNudge((kind) => signals.current(kind));
  const { after } = useSignals(
    open || nudge.view !== null || turn.running,
    nudge.offer,
  );
  useEffect(() => {
    signals.current = after;
  });

  const chat = useCurrentChat(accountId);
  const shownThread = chat.threadId;

  // Leaving the desk counts as using the chat, so the half hour runs from when the user last looked at it.
  const { touch, show } = chat;
  const close = useCallback(() => {
    touch();
    setOpen(false);
  }, [touch]);
  function toggle() {
    if (open) return close();
    setNow(Date.now());
    // A chat left alone too long gives way to a new one, unless Sirius is still working in it.
    if (!turn.running && chat.resume()) {
      turn.reset();
      setView("chat");
    }
    setOpen(true);
  }

  // Escape closes the desk only when the user is in it, and never the dialog underneath as well.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !root.current?.contains(document.activeElement))
        return;
      e.stopPropagation();
      close();
      cat.current?.focus();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, close]);

  const ensureThread = useCallback(async () => {
    if (shownThread) return shownThread;
    creating.current ??= copilotApi.createThread().then((t) => {
      show(t.id);
      return t.id;
    });
    try {
      return await creating.current;
    } finally {
      creating.current = null;
    }
  }, [shownThread, show]);

  async function ask(message: string, attachmentIds: string[]) {
    const id = await ensureThread();
    chat.touch();
    await turn.run(
      id,
      attachmentIds.length ? { message, attachmentIds } : { message },
    );
    // The chat has something in it now: it belongs in the list of earlier chats.
    void qc.invalidateQueries({ queryKey: queryKeys.copilot.threads() });
  }

  function startNew() {
    turn.reset();
    chat.startNew();
    setView("chat");
  }

  function openThread(id: string) {
    turn.reset();
    chat.show(id);
    setView("chat");
  }

  const spring = reduced
    ? { duration: 0 }
    : { type: "spring" as const, duration: 0.24, bounce: 0.22 };
  // Closed, the whole panel sits below the page; open, the cat rides on its top edge.
  const hidden = height + lift + 24;
  const asking = nudge.view !== null;
  const pose: CatPose =
    nudge.view?.phase === "running" || turn.running
      ? "working"
      : nudge.view?.phase === "done"
        ? "pleased"
        : open || asking || hovered
          ? "up"
          : quiet
            ? "asleep"
            : "peek";

  return (
    <div
      ref={root}
      data-sirius=""
      className="pointer-events-none fixed right-0 bottom-0 z-[80] w-full sm:right-5 sm:w-[25.5rem]"
    >
      <motion.section
        aria-label="Sirius"
        // Any aria-live value keeps an open modal from hiding this from screen readers; "off" announces nothing.
        aria-live="off"
        aria-hidden={!open}
        initial={false}
        // `0 - lift`, not `-lift`: negative zero is a value the animation never arrives at.
        animate={{ y: open ? 0 - lift : hidden }}
        transition={spring}
        style={{ height }}
        className={cn(
          "relative flex flex-col overflow-hidden rounded-t-2xl border border-[#353f47]/70 bg-card text-card-foreground sm:rounded-2xl dark:border-border",
          open
            ? "pointer-events-auto shadow-[0_24px_64px_-16px_rgb(20_24_28/0.55)]"
            : "shadow-none",
        )}
      >
        <div inert={!open} className="flex min-h-0 flex-1 flex-col">
          <DeskHeader
            working={turn.running}
            quiet={quiet}
            listing={view === "list"}
            onList={() => {
              setView((v) => (v === "list" ? "chat" : "list"));
              setNow(Date.now());
            }}
            onQuiet={() => {
              if (isQuiet()) speakAgain();
              else beQuiet();
              setQuiet(isQuiet());
              nudge.close();
            }}
            onNew={startNew}
            onClose={close}
          />

          {view === "list" ? (
            <ThreadList
              threads={threads.data}
              loading={threads.isLoading}
              currentId={shownThread}
              now={now}
              onOpen={openThread}
            />
          ) : (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background">
                <Conversation
                  threadId={shownThread}
                  live={turn.live}
                  running={turn.running}
                  unavailable={turn.unavailable}
                  expired={turn.expired}
                  onAsk={(message) => void ask(message, [])}
                  onMissing={startNew}
                  onAnswer={(id, decision) => {
                    if (!shownThread) return;
                    chat.touch();
                    void turn.run(shownThread, { action: { id, decision } });
                  }}
                  onAskAgain={(title) =>
                    shownThread &&
                    turn.run(shownThread, {
                      message: `Please prepare "${title}" again.`,
                    })
                  }
                />
              </div>
              <Composer
                disabled={turn.running}
                ensureThread={ensureThread}
                onSend={(message, attachmentIds) =>
                  void ask(message, attachmentIds)
                }
              />
            </>
          )}
        </div>
      </motion.section>

      {/* The cat spies over the page's bottom edge, and rides up on the desk's top edge when that opens. Its speech
          bubble is the nudge. */}
      <motion.div
        className="pointer-events-none absolute right-5 bottom-0"
        initial={false}
        animate={{ y: open ? -(height + lift) : 0 }}
        transition={spring}
      >
        {!open && (
          <NudgeBubble
            view={nudge.view}
            reduced={!!reduced}
            onAccept={() => void nudge.accept()}
            onDecline={nudge.decline}
            onClose={nudge.close}
            onHold={nudge.hold}
          />
        )}
        <button
          ref={cat}
          type="button"
          onClick={toggle}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setHovered(true)}
          onBlur={() => setHovered(false)}
          aria-live="off"
          aria-expanded={open}
          aria-label={open ? "Close the chat with Sirius" : "Chat with Sirius"}
          className="pointer-events-auto relative block cursor-pointer rounded-t-full px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <SiriusCat pose={pose} reduced={!!reduced} />
        </button>
      </motion.div>
    </div>
  );
}
