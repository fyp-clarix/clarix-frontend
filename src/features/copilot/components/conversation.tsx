"use client";

import { Skeleton } from "@/components/ui/skeleton";
import {
  ApiError,
  copilotApi,
  type CopilotMessage,
  type CopilotPart,
} from "@/lib/api";
import { usePageSnapshot } from "@/hooks/use-page-snapshot";
import { ArrowUpRightIcon } from "lucide-react";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import type { LiveTurn } from "../hooks/use-turn";
import { RichText } from "../lib/rich-text";
import { starters } from "../lib/starters";
import { useMessages } from "../queries";
import { ActionCard } from "./action-card";
import { SuggestionCard } from "@/features/agent/components/suggestions/suggestion-card";

type Props = {
  threadId: string | null;
  live: LiveTurn;
  running: boolean;
  unavailable: boolean;
  expired: ReadonlySet<string>;
  /** This chat no longer exists (or was never this account's): show a new one instead. */
  onMissing: () => void;
  /** A starter question was picked. */
  onAsk: (message: string) => void;
  onAnswer: (actionId: string, decision: "confirm" | "cancel") => void;
  onAskAgain: (title: string) => void;
};

/** The open conversation: the stored history, then the turn streaming in now. */
export function Conversation({
  threadId,
  live,
  running,
  unavailable,
  expired,
  onMissing,
  onAsk,
  onAnswer,
  onAskAgain,
}: Props) {
  const page = usePageSnapshot();
  const messages = useMessages(threadId);
  const gone =
    messages.error instanceof ApiError &&
    (messages.error.status === 404 || messages.error.status === 403);
  useEffect(() => {
    if (gone) onMissing();
  }, [gone, onMissing]);
  const end = useRef<HTMLDivElement>(null);
  const items = useMemo(() => messages.data ?? [], [messages.data]);
  const mine = live.threadId === threadId;
  // The messages query can refetch mid-turn (window focus, or a new conversation's first read), bringing the stored
  // copy of what was just sent; then the local bubble steps aside so the message never shows twice.
  const storedUserMessages = items.filter((m) => m.role === "USER").length;
  const showSent =
    mine && !!live.sent && storedUserMessages <= live.sent.priorUserMessages;

  // Each card's stored answer, from the user's "Confirmed" or "Cancelled" message.
  const answers = useMemo(() => {
    const map = new Map<string, "confirm" | "cancel">();
    for (const m of items)
      for (const p of m.parts)
        if (p.type === "action-answer") map.set(p.actionId, p.decision);
    return map;
  }, [items]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [items.length, live.text, live.cards.length, live.progress]);

  const cards = (parts: CopilotPart[]) =>
    parts.map((p) =>
      p.type === "action" ? (
        <ActionCard
          key={p.actionId}
          part={p}
          answer={answers.get(p.actionId) ?? null}
          expired={expired.has(p.actionId)}
          busy={running}
          onAnswer={(d) => onAnswer(p.actionId, d)}
          onAskAgain={() => onAskAgain(p.summary.title)}
        />
      ) : p.type === "recommendation" ? (
        <SuggestionCard
          key={p.recommendationId}
          compact
          suggestion={{
            id: p.recommendationId,
            type: p.recommendationType,
            status: p.status,
            explanation: p.explanation,
            eventId: p.eventId,
            proposedAction: p.proposedAction,
            scoreBreakdown: p.scoreBreakdown,
          }}
        />
      ) : null,
    );

  if (threadId && messages.isLoading)
    return (
      <div className="grid content-start gap-3 p-4" aria-busy="true">
        <Skeleton className="ml-auto h-10 w-3/5" />
        <Skeleton className="h-24 w-4/5" />
      </div>
    );

  const empty = items.length === 0 && !(mine && (live.sent || running));

  return (
    <div className="grid content-start gap-4 p-4" aria-live="polite">
      {empty && (
        <div className="grid gap-4 pt-5 pb-2">
          <div className="grid gap-1.5">
            <p className="font-heading text-[22px] leading-none font-bold tracking-wide text-foreground uppercase">
              What are we doing?
            </p>
            <p className="text-[13.5px] leading-relaxed text-muted-foreground">
              Ask me, or carry on and I&apos;ll speak up when I can help.
              Nothing changes without your OK.
            </p>
          </div>
          <ul className="grid gap-1.5" aria-label="Questions to start with">
            {starters(page.entities).map((question) => (
              <li key={question}>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => onAsk(question)}
                  className="group flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5 text-left text-[13.5px] text-foreground transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
                >
                  {question}
                  <ArrowUpRightIcon
                    className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {items.map((m) => (
        <Message key={m.id} message={m}>
          {cards(m.parts)}
        </Message>
      ))}

      {showSent && live.sent && (
        <UserBubble
          text={live.sent.text}
          attachmentIds={live.sent.attachmentIds}
        />
      )}
      {mine && running && (
        <div className="grid gap-2.5">
          {live.text && <SiriusBubble text={live.text} />}
          {cards(live.cards)}
          <p
            className="flex w-fit items-center gap-2.5 rounded-2xl rounded-tl-md border border-border bg-card px-3.5 py-2 font-mono text-[11px] tracking-wide text-muted-foreground"
            role="status"
          >
            <span className="flex gap-1" aria-hidden="true">
              {[0, 160, 320].map((delay) => (
                <span
                  key={delay}
                  style={{ animationDelay: `${delay}ms` }}
                  className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse"
                />
              ))}
            </span>
            {live.progress ?? "On it…"}
          </p>
        </div>
      )}
      {mine && live.error && (
        <p className="rounded-xl border border-destructive/30 bg-destructive/8 px-3 py-2 text-[13px] text-destructive">
          {live.error}
        </p>
      )}
      {unavailable && (
        <p className="rounded-xl border border-border bg-card px-3 py-2 text-[13px] text-muted-foreground">
          Sirius is away right now. Try again in a moment.
        </p>
      )}
      <div ref={end} />
    </div>
  );
}

function Message({
  message,
  children,
}: {
  message: CopilotMessage;
  children: ReactNode;
}) {
  const answer = message.parts.find((p) => p.type === "action-answer");
  // The user's answer to a card shows as a chip under that card, not as a chat bubble.
  if (message.role === "USER" && answer) return null;
  if (message.role === "USER") {
    const ids = message.parts.flatMap((p) =>
      p.type === "attachment" ? [p.attachmentId] : [],
    );
    return <UserBubble text={message.content} attachmentIds={ids} />;
  }
  return (
    <div className="grid gap-2.5">
      {message.content.trim() && <SiriusBubble text={message.content} />}
      {children}
    </div>
  );
}

/** What Sirius says: a bubble on its side of the chat. */
function SiriusBubble({ text }: { text: string }) {
  return (
    <div className="w-fit max-w-[92%] rounded-2xl rounded-tl-md border border-border bg-card px-3.5 py-2.5 text-[14px] leading-relaxed text-card-foreground [&_ol]:my-1 [&_p+p]:mt-2 [&_ul]:my-1">
      <RichText text={text} />
    </div>
  );
}

function UserBubble({
  text,
  attachmentIds,
}: {
  text: string;
  attachmentIds: string[];
}) {
  return (
    <div className="ml-auto grid max-w-[85%] justify-items-end gap-1.5">
      {attachmentIds.length > 0 && (
        <div className="flex flex-wrap justify-end gap-1.5">
          {attachmentIds.map((id) => (
            // eslint-disable-next-line @next/next/no-img-element -- private, cookie-authenticated image
            <img
              key={id}
              src={copilotApi.attachmentUrl(id)}
              alt="Attached image"
              className="size-16 rounded-xl border border-border object-cover"
            />
          ))}
        </div>
      )}
      <p className="rounded-2xl rounded-br-md bg-[#353f47] px-3.5 py-2 text-[14px] leading-relaxed whitespace-pre-wrap text-[#f6f2ea] dark:bg-[#3a454e] dark:text-[#e4e2dc]">
        {text}
      </p>
    </div>
  );
}
