"use client";

import { ApiError, copilotApi, type Nudge, type NudgeLink } from "@/lib/api";
import { dialogOpener, formHandle } from "@/lib/copilot-screen";
import { refreshAid } from "@/lib/refresh-aid";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { IGNORED_FOR, isMuted, isQuiet, mute } from "../lib/muted";

/** How long the cat waits for an answer before it ducks back down. */
const ASK_FOR = 12_000;
const DONE_FOR = 6_000;
const FAILED_FOR = 8_000;

export type NudgeView =
  | { phase: "asking"; nudge: Nudge }
  | { phase: "running"; nudge: Nudge; progress: string | null }
  | { phase: "done"; nudge: Nudge; text: string; links: NudgeLink[] }
  | { phase: "failed"; nudge: Nudge; message: string };

/**
 * The one nudge on show and what became of it. Accepting is the user's approval: a server proposal is carried out by
 * the backend and its progress streamed here, a fill puts values into the form on screen, a screen action opens a
 * dialog or page. `onSettled` fires once it went through, with the nudge's kind, so Sirius can follow up.
 */
export function useNudge(onSettled: (kind: string) => void) {
  const qc = useQueryClient();
  const router = useRouter();
  const [view, setView] = useState<NudgeView | null>(null);
  /** The user is reading or pointing at the bubble: don't take it away. */
  const [held, setHeld] = useState(false);
  const busy = useRef(false);
  const settled = useRef(onSettled);
  useEffect(() => {
    settled.current = onSettled;
  });

  const offer = useCallback((nudge: Nudge) => {
    // The server already leaves these out; this covers an answer that was on its way when the user said no.
    if (busy.current || isQuiet() || isMuted(nudge.key)) return;
    setHeld(false);
    setView((current) =>
      // Never replace a question the user hasn't answered or work still running.
      current && current.phase !== "done" && current.phase !== "failed"
        ? current
        : { phase: "asking", nudge },
    );
  }, []);

  const decline = useCallback(() => {
    setView((current) => {
      if (current?.phase === "asking") {
        mute(current.nudge.key);
        void copilotApi.declineNudge(current.nudge.id).catch(() => {});
      }
      return null;
    });
  }, []);

  const close = useCallback(() => setView(null), []);

  const accept = useCallback(async () => {
    if (busy.current || view?.phase !== "asking") return;
    const { nudge } = view;
    const { proposal } = nudge;
    const fail = (message: string) =>
      setView({ phase: "failed", nudge, message });

    if (proposal.type === "screen") {
      const { action } = proposal;
      if (action.do === "navigate") router.push(action.href);
      else {
        const open = dialogOpener(action.dialog);
        if (!open) return fail("That isn't on this screen any more.");
        open(action.params ?? {});
      }
      // Asked and answered: the same offer shouldn't come straight back.
      mute(nudge.key, IGNORED_FOR);
      setView(null);
      settled.current(nudge.kind);
      return;
    }

    const form =
      proposal.type === "fill" ? formHandle(proposal.form) : undefined;
    if (proposal.type === "fill" && !form)
      return fail("That form isn't open any more.");

    busy.current = true;
    setView({ phase: "running", nudge, progress: null });
    const out: { view: NudgeView | null } = { view: null };
    try {
      await copilotApi.acceptNudge(
        nudge.id,
        proposal.type === "fill" && form
          ? { name: proposal.form, values: form.values() }
          : undefined,
        (e) => {
          switch (e.event) {
            case "progress":
              setView({ phase: "running", nudge, progress: e.data.text });
              break;
            case "fill":
              formHandle(e.data.form)?.apply(e.data.values);
              break;
            case "done":
              out.view = {
                phase: "done",
                nudge,
                text: e.data.text,
                links: e.data.links ?? [],
              };
              break;
            case "error":
              out.view = { phase: "failed", nudge, message: e.data.message };
              break;
          }
        },
      );
    } catch (error) {
      out.view = {
        phase: "failed",
        nudge,
        message:
          error instanceof ApiError && error.status === 409
            ? "That offer ran out. I'll ask again if it still helps."
            : error instanceof ApiError && error.status === 503
              ? "I can't reach my desk right now."
              : "That didn't go through.",
      };
    } finally {
      busy.current = false;
    }
    const result: NudgeView = out.view ?? {
      phase: "failed",
      nudge,
      message: "That didn't go through.",
    };
    if (proposal.type === "server") await refreshAid(qc);
    mute(nudge.key, IGNORED_FOR);
    setHeld(false);
    setView(result);
    if (result.phase === "done") settled.current(nudge.kind);
  }, [view, router, qc]);

  // The cat goes back down by itself: after a while with no answer, and a little after reporting.
  const phase = view?.phase;
  const key = view?.nudge.key;
  useEffect(() => {
    if (!phase || phase === "running" || held) return;
    const wait =
      phase === "asking" ? ASK_FOR : phase === "done" ? DONE_FOR : FAILED_FOR;
    const timer = window.setTimeout(() => {
      if (phase === "asking" && key) mute(key, IGNORED_FOR);
      setView(null);
    }, wait);
    return () => window.clearTimeout(timer);
  }, [phase, key, held]);

  return { view, offer, accept, decline, close, hold: setHeld };
}
