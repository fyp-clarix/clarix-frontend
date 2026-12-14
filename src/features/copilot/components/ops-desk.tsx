"use client";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { timeAgo } from "@/lib/format";
import { useHydrated } from "@/hooks/use-hydrated";
import { copilotApi, queryKeys } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDownIcon, MessagesSquareIcon, PlusIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useDeskHeight } from "../hooks/use-desk-height";
import { useTurn } from "../hooks/use-turn";
import { useThreads } from "../queries";
import { Composer } from "./composer";
import { Conversation } from "./conversation";

/** How long the desk takes to "hear" the bell before it rises. */
const ANSWER_DELAY = 750;
/** The landing page has its own world; the copilot starts once you are inside. */
const HIDDEN_ON = new Set(["/"]);

/**
 * The copilot as an "Ops Desk": the page's bottom edge is the counter and a service bell sits on it at the bottom
 * right. Ringing the bell sends a ripple out; a moment later the desk slides up with the agent on duty.
 */
export function OpsDesk() {
  const { account } = useAuth();
  const hydrated = useHydrated();
  const pathname = usePathname();
  if (!hydrated || !account || HIDDEN_ON.has(pathname)) return null;
  return <Desk key={account.id} />;
}

function Desk() {
  const height = useDeskHeight();
  const reduced = useReducedMotion();
  const qc = useQueryClient();
  const [phase, setPhase] = useState<"closed" | "ringing" | "open">("closed");
  const open = phase === "open";
  const [rings, setRings] = useState(0);
  const answer = useRef<number | undefined>(undefined);
  const [view, setView] = useState<"chat" | "list">("chat");
  const [threadId, setThreadId] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const threads = useThreads(open);
  const turn = useTurn();
  const creating = useRef<Promise<string> | null>(null);
  const bell = useRef<HTMLButtonElement>(null);

  // Reopen the latest conversation the first time the desk opens.
  const latest = threads.data?.[0]?.id ?? null;
  const [picked, setPicked] = useState(false);
  const shownThread = picked ? threadId : (threadId ?? latest);

  const close = useCallback(() => {
    window.clearTimeout(answer.current);
    setPhase("closed");
  }, []);

  // Ringing opens the desk after a short wait, as if someone at the front desk heard the bell and came over.
  const ring = useCallback(() => {
    if (phase === "ringing") return;
    // Closing just lets the desk doze off again: no ring, no ripple.
    if (phase === "open") return close();
    setRings((n) => n + 1);
    setPhase("ringing");
    setNow(Date.now());
    answer.current = window.setTimeout(
      () => setPhase("open"),
      reduced ? 0 : ANSWER_DELAY,
    );
  }, [phase, close, reduced]);

  useEffect(() => () => window.clearTimeout(answer.current), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        bell.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  const ensureThread = useCallback(async () => {
    if (shownThread) return shownThread;
    creating.current ??= copilotApi.createThread().then((t) => {
      setThreadId(t.id);
      setPicked(true);
      void qc.invalidateQueries({ queryKey: queryKeys.copilot.threads() });
      return t.id;
    });
    try {
      return await creating.current;
    } finally {
      creating.current = null;
    }
  }, [shownThread, qc]);

  function startNew() {
    turn.reset();
    setThreadId(null);
    setPicked(true);
    setView("chat");
  }

  function openThread(id: string) {
    turn.reset();
    setThreadId(id);
    setPicked(true);
    setView("chat");
  }

  const spring = reduced
    ? { duration: 0 }
    : { type: "spring" as const, duration: 0.24, bounce: 0.22 };
  // Closed, the whole panel sits below the page; open, the bell rides on its top edge.
  const hidden = height + 24;

  return (
    <div className="pointer-events-none fixed right-0 bottom-0 z-40 w-full sm:right-6 sm:w-[26rem]">
      <motion.section
        aria-label="Ops Desk"
        aria-hidden={!open}
        initial={false}
        animate={{ y: open ? 0 : hidden }}
        transition={spring}
        style={{ height }}
        className={cn(
          "relative flex flex-col rounded-t-lg border-x border-t border-border bg-card text-card-foreground",
          open
            ? "pointer-events-auto shadow-[0_-18px_48px_-12px_rgb(20_24_28/0.35)]"
            : "shadow-none",
        )}
      >
        <div inert={!open} className="flex min-h-0 flex-1 flex-col">
          <header className="flex items-center gap-2.5 border-b border-border px-4 py-2.5">
            <Image
              src="/hajimi-circle-frame.png"
              alt=""
              width={32}
              height={32}
              sizes="32px"
              className="size-8 shrink-0 rounded-full border border-primary/50 object-cover"
            />
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <h2 className="truncate font-heading text-[17px] leading-none font-bold tracking-wide uppercase">
                Agent Sirius
              </h2>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#7f9a8e]/50 bg-[#7f9a8e]/12 px-2 py-0.5 font-mono text-[10px] tracking-[0.1em] text-[#3f5f51] uppercase dark:text-[#a8cbb9]">
                <span
                  className={cn(
                    "size-1.5 rounded-full bg-[#5f8a76]",
                    turn.running && "animate-pulse",
                  )}
                  aria-hidden="true"
                />
                {turn.running ? "Working" : "On duty"}
              </span>
            </div>
            <DeskButton
              label={
                view === "list" ? "Back to the conversation" : "Conversations"
              }
              onClick={() => {
                setView((v) => (v === "list" ? "chat" : "list"));
                setNow(Date.now());
              }}
              active={view === "list"}
            >
              <MessagesSquareIcon className="size-4" aria-hidden="true" />
            </DeskButton>
            <DeskButton label="New conversation" onClick={startNew}>
              <PlusIcon className="size-4" aria-hidden="true" />
            </DeskButton>
            <DeskButton label="Close the Ops Desk" onClick={close}>
              <ChevronDownIcon className="size-4" aria-hidden="true" />
            </DeskButton>
          </header>

          {view === "list" ? (
            <nav
              aria-label="Conversations"
              className="min-h-0 flex-1 overflow-y-auto"
            >
              {threads.isLoading ? (
                <p className="p-4 text-[13px] text-muted-foreground">
                  Loading…
                </p>
              ) : !threads.data?.length ? (
                <p className="p-4 text-[13px] text-muted-foreground">
                  No conversations yet.
                </p>
              ) : (
                <ul>
                  {threads.data.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => openThread(t.id)}
                        className={cn(
                          "grid w-full gap-0.5 border-b border-border px-4 py-2.5 text-left transition-colors hover:bg-muted/60",
                          t.id === shownThread && "bg-primary/8",
                        )}
                      >
                        <span className="truncate text-[14px]">
                          {t.title || "New conversation"}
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
          ) : (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <Conversation
                  threadId={shownThread}
                  live={turn.live}
                  running={turn.running}
                  unavailable={turn.unavailable}
                  expired={turn.expired}
                  onAnswer={(id, decision) =>
                    shownThread &&
                    turn.run(shownThread, { action: { id, decision } })
                  }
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
                onSend={async (message, attachmentIds) => {
                  const id = await ensureThread();
                  void turn.run(
                    id,
                    attachmentIds.length
                      ? { message, attachmentIds }
                      : { message },
                  );
                }}
              />
            </>
          )}
        </div>
      </motion.section>

      {/* The page's bottom edge is the counter: only the service bell sits on it. Ringing it sends a ripple out;
          the desk takes a moment to "hear" it before the panel rises, and the bell rides up on the panel's edge. */}
      <motion.div
        className="pointer-events-auto absolute right-7 bottom-0"
        initial={false}
        animate={{ y: open ? -height : 0 }}
        transition={open ? spring : { ...spring, delay: 0 }}
      >
        <AnimatePresence>
          {phase === "closed" && (
            // The desk is dozing until someone rings: a loop of Zs drifting up from the bell. Ringing scatters them.
            <motion.span
              key="snooze"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{
                opacity: 1,
                transition: { duration: 0.4, delay: 0.3 },
              }}
              exit={
                reduced
                  ? { opacity: 0, transition: { duration: 0 } }
                  : {
                      opacity: 0,
                      y: -10,
                      scale: 1.3,
                      transition: { duration: 0.14, ease: "easeOut" },
                    }
              }
              className="pointer-events-none absolute bottom-full left-1/2 mb-0.5 block h-12 w-10 origin-bottom-left"
            >
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="absolute bottom-0 left-1 font-heading font-extrabold text-primary opacity-0 motion-safe:animate-[desk-snooze_2.7s_ease-out_infinite] motion-reduce:opacity-60"
                  style={{
                    fontSize: 13 + i * 4,
                    animationDelay: `${i * 0.9}s`,
                    left: 2 + i * 8,
                    bottom: i * 11,
                  }}
                >
                  z
                </span>
              ))}
            </motion.span>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {phase === "ringing" && (
            // Startled awake: a "!" jolts up over the bell with a few shock lines, then the desk answers.
            <motion.span
              key="startled"
              aria-hidden="true"
              className="pointer-events-none absolute bottom-full left-1/2 mb-1 block h-12 w-12 -translate-x-1/2"
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              <motion.span
                className="absolute bottom-0 left-1/2 -ml-1.5 block origin-bottom font-heading text-[26px] leading-none font-extrabold text-primary"
                initial={
                  reduced ? false : { y: 8, scale: 0.2, rotate: 0, opacity: 0 }
                }
                animate={
                  reduced
                    ? { opacity: 1 }
                    : {
                        y: [8, -6, 0, -2, 0],
                        scale: [0.2, 1.35, 0.95, 1.05, 1],
                        rotate: [0, -12, 10, -5, 0],
                        opacity: 1,
                      }
                }
                transition={{ duration: 0.5, ease: "easeOut" }}
              >
                !
              </motion.span>
              {!reduced &&
                [-48, 0, 48].map((angle) => (
                  <motion.span
                    key={angle}
                    className="absolute bottom-[30px] left-1/2 block h-2.5 w-0.5 origin-[50%_40px] rounded-full bg-primary"
                    style={{ rotate: angle, marginLeft: -1 }}
                    initial={{ opacity: 0, scaleY: 0.2 }}
                    animate={{ opacity: [0, 1, 0], scaleY: [0.2, 1, 0.6] }}
                    transition={{
                      duration: 0.45,
                      delay: 0.08,
                      ease: "easeOut",
                    }}
                  />
                ))}
            </motion.span>
          )}
        </AnimatePresence>
        {!reduced &&
          rings > 0 &&
          [0, 0.14, 0.28].map((delay) => (
            <motion.span
              key={`${rings}-${delay}`}
              aria-hidden="true"
              initial={{ scale: 0.35, opacity: 0.6 }}
              animate={{ scale: 3.4, opacity: 0 }}
              transition={{ duration: 0.9, delay, ease: [0.2, 0.7, 0.3, 1] }}
              className="pointer-events-none absolute bottom-0 left-1/2 -ml-5 size-10 rounded-full border-2 border-primary"
            />
          ))}
        <button
          ref={bell}
          type="button"
          onClick={ring}
          aria-expanded={open}
          aria-label={
            open
              ? "Close the Ops Desk"
              : phase === "ringing"
                ? "Ringing the Ops Desk"
                : "Ring for the Ops Desk"
          }
          className="relative block rounded-t-full px-1.5 pt-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <motion.span
            key={rings}
            className="block origin-bottom"
            initial={false}
            animate={
              rings && !reduced
                ? {
                    rotate: [0, -16, 13, -9, 5, -2, 0],
                    y: [0, -2, 0, -1, 0, 0, 0],
                  }
                : { rotate: 0 }
            }
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <ServiceBell />
          </motion.span>
        </button>
      </motion.div>
    </div>
  );
}

function DeskButton({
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
      title={label}
      onClick={onClick}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
        active && "bg-muted text-foreground",
      )}
    >
      {children}
    </button>
  );
}

/** A brass counter bell: plate, dome and plunger. */
function ServiceBell() {
  return (
    <svg
      width="44"
      height="34"
      viewBox="0 0 44 34"
      aria-hidden="true"
      className="block drop-shadow-[0_2px_2px_rgb(0_0_0/0.25)]"
    >
      <defs>
        <linearGradient id="desk-bell-dome" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f1dcae" />
          <stop offset="0.45" stopColor="#c9a66b" />
          <stop offset="1" stopColor="#7e5f2a" />
        </linearGradient>
      </defs>
      <rect x="19.5" y="2" width="5" height="5" rx="1.2" fill="#1a2026" />
      <rect x="20.8" y="6" width="2.4" height="4" fill="#4b555d" />
      <path
        d="M5 28 C5 16 12 9.5 22 9.5 C32 9.5 39 16 39 28 Z"
        fill="url(#desk-bell-dome)"
      />
      <path
        d="M11 22 C12.5 16.5 16 13.5 20.5 12.6"
        stroke="#fbf3df"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
        opacity="0.75"
      />
      <rect x="2" y="28" width="40" height="4.5" rx="1.6" fill="#1a2026" />
      <rect
        x="2"
        y="28"
        width="40"
        height="1.2"
        rx="0.6"
        fill="#c9a66b"
        opacity="0.6"
      />
    </svg>
  );
}
