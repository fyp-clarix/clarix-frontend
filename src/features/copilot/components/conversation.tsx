"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { copilotApi, type CopilotMessage, type CopilotPart } from "@/lib/api";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import type { LiveTurn } from "../hooks/use-turn";
import { RichText } from "../lib/rich-text";
import { useMessages } from "../queries";
import { ActionCard } from "./action-card";
import { SuggestionCard } from "@/features/agent/components/suggestions/suggestion-card";

type Props = {
  threadId: string | null;
  live: LiveTurn;
  running: boolean;
  unavailable: boolean;
  expired: ReadonlySet<string>;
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
  onAnswer,
  onAskAgain,
}: Props) {
  const messages = useMessages(threadId);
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
        <div className="grid gap-2 py-6 text-[14px] text-muted-foreground">
          <p className="text-foreground">What do you need from the desk?</p>
          <p>
            Ask about stock, requests, missions or donations, or ask for a
            change. Every change comes back as a card for you to confirm first.
          </p>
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
          {live.text && (
            <div className="text-[14px] leading-relaxed [&_ol]:my-1 [&_p+p]:mt-2 [&_ul]:my-1">
              <RichText text={live.text} />
            </div>
          )}
          {cards(live.cards)}
          <p className="flex items-center gap-2 font-mono text-[11px] tracking-wide text-muted-foreground">
            <span
              className="size-1.5 animate-pulse rounded-full bg-primary"
              aria-hidden="true"
            />
            {live.progress ?? "On it…"}
          </p>
        </div>
      )}
      {mine && live.error && (
        <p className="text-[13px] text-destructive">{live.error}</p>
      )}
      {unavailable && (
        <p className="rounded-sm border border-border bg-muted/50 px-3 py-2 text-[13px] text-muted-foreground">
          The copilot isn&apos;t available right now.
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
      {message.content.trim() && (
        <div className="text-[14px] leading-relaxed [&_ol]:my-1 [&_p+p]:mt-2 [&_ul]:my-1">
          <RichText text={message.content} />
        </div>
      )}
      {children}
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
              className="size-16 rounded-sm border border-border object-cover"
            />
          ))}
        </div>
      )}
      <p className="rounded-md rounded-br-sm bg-secondary px-3 py-2 text-[14px] leading-relaxed whitespace-pre-wrap text-secondary-foreground">
        {text}
      </p>
    </div>
  );
}
