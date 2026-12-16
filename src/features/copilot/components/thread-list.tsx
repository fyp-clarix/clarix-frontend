"use client";

import type { CopilotThread } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Earlier chats with Sirius, newest first; what it did on its own initiative is kept as one of them. */
export function ThreadList({
  threads,
  loading,
  currentId,
  now,
  onOpen,
}: {
  threads: CopilotThread[] | undefined;
  loading: boolean;
  currentId: string | null;
  now: number;
  onOpen: (id: string) => void;
}) {
  return (
    <nav
      aria-label="Earlier chats"
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background p-2"
    >
      {loading ? (
        <p className="p-3 text-[13px] text-muted-foreground">Loading…</p>
      ) : !threads?.length ? (
        <p className="p-3 text-[13px] text-muted-foreground">No chats yet.</p>
      ) : (
        <ul className="grid gap-1">
          {threads.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                aria-current={t.id === currentId ? "true" : undefined}
                onClick={() => onOpen(t.id)}
                className={cn(
                  "grid w-full gap-0.5 rounded-xl border border-transparent px-3 py-2.5 text-left transition-colors hover:bg-card focus-visible:outline-2 focus-visible:outline-ring",
                  t.id === currentId && "border-border bg-card",
                )}
              >
                <span className="truncate text-[14px] text-foreground">
                  {t.title || "New chat"}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {timeAgo(t.updatedAt, now)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
