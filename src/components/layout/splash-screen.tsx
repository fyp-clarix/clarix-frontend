"use client";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

export const SPLASH_KEY = "clarix-splash";
const LANDING_READY = "clarix:landing-ready";
const MIN_MS = 3400;
const MAX_MS = 5000;
const EXIT_MS = 750;
const LETTERS = "CLARIX".split("");

/**
 * Runs in <head> before the first paint: once the splash has shown this session, it never flashes again.
 * Blocked storage throws, which leaves the splash showing once more: harmless.
 */
export const splashScript = `try{if(sessionStorage.getItem("${SPLASH_KEY}"))document.documentElement.dataset.splash="seen"}catch(e){}`;

/**
 * The landing page's splash (2026-12-01): server-rendered so it covers the page before hydration. It waits for
 * the session check, the landing worlds and a short beat, then lifts like a curtain onto the page. `onOpen` fires
 * as the curtain starts, so the page can begin its own intro just as it is revealed. Once per browser session.
 */
export function SplashScreen({ onOpen }: { onOpen?: () => void }) {
  const { isLoading } = useAuth();
  const [phase, setPhase] = useState<"on" | "leaving" | "gone">("on");
  const [started] = useState(() =>
    typeof performance === "undefined" ? 0 : performance.now(),
  );
  const [landingReady, setLandingReady] = useState(false);

  useEffect(() => {
    const ready = () => setLandingReady(true);
    if (document.documentElement.dataset.landingReady) queueMicrotask(ready);
    window.addEventListener(LANDING_READY, ready);
    return () => window.removeEventListener(LANDING_READY, ready);
  }, []);

  useEffect(() => {
    // Already shown this session: the head script hid it with CSS, so the page starts at once.
    if (document.documentElement.dataset.splash === "seen") {
      onOpen?.();
      return;
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const leave = () => {
      try {
        sessionStorage.setItem(SPLASH_KEY, "1");
      } catch {
        // Storage blocked: the splash just shows again next load.
      }
      onOpen?.();
      setPhase("leaving");
    };
    const cap = window.setTimeout(leave, still ? 1200 : MAX_MS);
    let ready: number | undefined;
    if (!isLoading && landingReady)
      ready = window.setTimeout(
        leave,
        Math.max(0, (still ? 600 : MIN_MS) - (performance.now() - started)),
      );
    return () => {
      window.clearTimeout(cap);
      window.clearTimeout(ready);
    };
  }, [isLoading, landingReady, started, onOpen]);

  useEffect(() => {
    if (phase !== "leaving") return;
    const done = window.setTimeout(() => setPhase("gone"), EXIT_MS + 50);
    return () => window.clearTimeout(done);
  }, [phase]);

  if (phase === "gone") return null;
  const leaving = phase === "leaving";
  return (
    <div
      data-splash-screen
      className={cn(
        "fixed inset-0 z-100 grid place-items-center bg-background text-foreground print:hidden",
        // The curtain: the panel clips away upwards, revealing the page from the bottom.
        "[clip-path:inset(0_0_0_0)] transition-[clip-path,opacity] duration-[750ms] ease-[cubic-bezier(.76,0,.24,1)] motion-reduce:transition-opacity motion-reduce:duration-300",
        leaving &&
          "pointer-events-none [clip-path:inset(0_0_100%_0)] motion-reduce:[clip-path:inset(0_0_0_0)] motion-reduce:opacity-0",
      )}
    >
      <span role="status" className="sr-only">
        Loading Clarix
      </span>
      <div
        className={cn(
          "grid justify-items-center gap-6 transition-[opacity,transform] duration-500 ease-out",
          leaving && "-translate-y-4 opacity-0",
        )}
        aria-hidden="true"
      >
        <div className="flex font-stencil text-[clamp(4.5rem,13vw,9rem)] leading-none font-extrabold tracking-[0.08em]">
          {LETTERS.map((letter, i) => (
            <span
              key={i}
              className="motion-safe:animate-[splash-letter_800ms_cubic-bezier(.2,.7,.2,1)_both]"
              style={{ animationDelay: `${200 + i * 110}ms` }}
            >
              {letter}
            </span>
          ))}
        </div>
        {/* A relief route drawing across, ending at a pin. */}
        <svg
          viewBox="0 0 320 24"
          className="w-[min(22rem,70vw)] overflow-visible"
        >
          <path
            d="M2 16 C 70 2, 120 22, 180 12 S 270 4, 300 12"
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.5"
            strokeLinecap="round"
            pathLength={1}
            className="[stroke-dasharray:1] [stroke-dashoffset:0] motion-safe:animate-[splash-route_1100ms_ease-in-out_900ms_both]"
          />
          <circle
            cx="300"
            cy="12"
            r="5"
            fill="var(--primary)"
            className="motion-safe:animate-[splash-pin_900ms_ease-out_1950ms_both]"
          />
        </svg>
        <span className="font-mono text-xs tracking-[0.28em] text-muted-foreground uppercase motion-safe:animate-[splash-fade_600ms_ease-out_1900ms_both]">
          Relief, coordinated.
        </span>
      </div>
      <span
        className={cn(
          "absolute bottom-8 font-mono text-[10.5px] tracking-[0.18em] text-muted-foreground/80 uppercase transition-opacity duration-300",
          leaving && "opacity-0",
        )}
        aria-hidden="true"
      >
        Final-year project · APU
      </span>
    </div>
  );
}
