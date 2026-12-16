"use client";

import { usePageSnapshot } from "@/hooks/use-page-snapshot";
import { cn } from "@/lib/utils";
import {
  ChevronDownIcon,
  EyeIcon,
  HistoryIcon,
  MessageSquarePlusIcon,
  MoonIcon,
} from "lucide-react";
import type { ReactNode } from "react";

/**
 * The top of the chat card: the ledge the cat sits on. Says what Sirius is doing and what it is looking at (the page
 * context sent with each message, so the user knows what "this" means), with the card's few controls.
 */
export function DeskHeader({
  working,
  quiet,
  listing,
  onList,
  onQuiet,
  onNew,
  onClose,
}: {
  working: boolean;
  quiet: boolean;
  listing: boolean;
  onList: () => void;
  onQuiet: () => void;
  onNew: () => void;
  onClose: () => void;
}) {
  const page = usePageSnapshot();
  const looking =
    [page.entities?.at(-1)?.label, page.view].filter(Boolean).join(" · ") ||
    null;
  const state = working ? "Working" : quiet ? "Napping" : "Watching";

  return (
    <header className="grid gap-1.5 bg-[#353f47] px-4 pt-3 pb-3 text-[#f6f2ea] dark:bg-[#262e35] dark:text-[#e4e2dc]">
      <div className="flex items-center gap-2">
        {/* The right end stays clear: the cat's paws rest on this edge. */}
        <h2 className="font-heading text-[19px] leading-none font-bold tracking-[0.06em] uppercase">
          Sirius
        </h2>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.12em] uppercase opacity-80">
          <span
            className={cn(
              "size-1.5 rounded-full",
              quiet && !working ? "bg-current opacity-50" : "bg-[#c9a66b]",
              working && "motion-safe:animate-pulse",
            )}
            aria-hidden="true"
          />
          {state}
        </span>
        <div className="ml-auto flex items-center gap-0.5">
          <HeaderButton
            label={listing ? "Back to the chat" : "Earlier chats"}
            active={listing}
            onClick={onList}
          >
            <HistoryIcon className="size-4" aria-hidden="true" />
          </HeaderButton>
          <HeaderButton
            label={
              quiet
                ? "Let Sirius suggest things again"
                : "No suggestions for an hour"
            }
            active={quiet}
            onClick={onQuiet}
          >
            <MoonIcon className="size-4" aria-hidden="true" />
          </HeaderButton>
          <HeaderButton label="New chat" onClick={onNew}>
            <MessageSquarePlusIcon className="size-4" aria-hidden="true" />
          </HeaderButton>
          <HeaderButton label="Close the chat" onClick={onClose}>
            <ChevronDownIcon className="size-4" aria-hidden="true" />
          </HeaderButton>
        </div>
      </div>
      <p
        className="flex min-w-0 items-center gap-1.5 font-mono text-[11px] opacity-70"
        title={
          looking
            ? "Sent with your message, so Sirius knows what you mean by “this”"
            : undefined
        }
      >
        <EyeIcon className="size-3 shrink-0" aria-hidden="true" />
        <span className="truncate">
          {looking ?? "Nothing in particular on this page"}
        </span>
      </p>
    </header>
  );
}

function HeaderButton({
  label,
  onClick,
  active,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full text-current/75 transition-colors hover:bg-white/12 hover:text-current focus-visible:outline-2 focus-visible:outline-[#c9a66b]",
        active && "bg-white/16 text-current",
      )}
    >
      {children}
    </button>
  );
}
