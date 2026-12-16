"use client";

import { cn } from "@/lib/utils";
import { motion } from "motion/react";
import { useRef } from "react";
import { useGaze } from "../hooks/use-gaze";

/**
 * How much of the cat shows. `peek`: ears and eyes over the edge, watching. `up`: the whole face with its paws on the
 * edge, because it has something to say or the desk is open. `working`: up, eyes down, paws busy. `pleased`: up, eyes
 * shut in a smile, after something went through. `asleep`: peeking with its eyes shut, while suggestions are off.
 */
export type CatPose = "peek" | "asleep" | "up" | "working" | "pleased";

/** Pixels the cat sinks below the edge in each pose (the drawing is 66 tall). */
const SINK: Record<CatPose, number> = {
  peek: 23,
  asleep: 23,
  up: 0,
  working: 0,
  pleased: 0,
};

const FUR = "fill-[#353f47] dark:fill-[#6a7680]";
const FUR_LIGHT = "fill-[#46525b] dark:fill-[#7d8a94]";
const LINE = "stroke-[#f6f2ea]/55 dark:stroke-[#14181c]/60";

/**
 * Sirius, the copilot, as a cat spying over the bottom edge of the page. Its pupils follow the pointer and it blinks
 * now and then. Drawn in code, so it needs no image and stays sharp at any size.
 */
export function SiriusCat({
  pose,
  reduced,
  className,
}: {
  pose: CatPose;
  reduced: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const watching = pose === "peek" || pose === "up";
  useGaze(ref, watching && !reduced);
  const spring = reduced
    ? { duration: 0 }
    : { type: "spring" as const, duration: 0.42, bounce: 0.32 };

  return (
    <motion.span
      ref={ref}
      aria-hidden="true"
      initial={false}
      animate={{ y: SINK[pose] }}
      transition={spring}
      className={cn("block", className)}
    >
      <svg
        width="76"
        height="66"
        viewBox="0 0 76 66"
        className="block overflow-visible drop-shadow-[0_3px_4px_rgb(0_0_0/0.28)]"
      >
        {/* Ears */}
        <path d="M11 29 L15 4 L34 18 Z" className={FUR} />
        <path d="M65 29 L61 4 L42 18 Z" className={FUR} />
        <path d="M16.5 22 L18 10.5 L27 17.5 Z" fill="#c9a66b" opacity="0.85" />
        <path d="M59.5 22 L58 10.5 L49 17.5 Z" fill="#c9a66b" opacity="0.85" />
        {/* Head */}
        <ellipse cx="38" cy="39" rx="28.5" ry="23.5" className={FUR} />
        <path
          d="M30 17.5 L32.5 24 M38 16 L38 23 M46 17.5 L43.5 24"
          className={cn(LINE, "fill-none")}
          strokeWidth="1.3"
          strokeLinecap="round"
          opacity="0.45"
        />

        {pose === "asleep" ? (
          // Napping ("no suggestions for an hour"): eyes shut, still peeking over the edge.
          <g
            className="fill-none stroke-[#f1dcae]"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.85"
          >
            <path d="M20 36.5 Q26 41.5 32 36.5" />
            <path d="M44 36.5 Q50 41.5 56 36.5" />
          </g>
        ) : pose === "pleased" ? (
          <g
            className="fill-none stroke-[#f1dcae]"
            strokeWidth="2.4"
            strokeLinecap="round"
          >
            <path d="M19.5 38 Q26 31 32.5 38" />
            <path d="M43.5 38 Q50 31 56.5 38" />
          </g>
        ) : (
          // Blinks by squashing the eyes shut for a moment, every few seconds.
          <motion.g
            style={{ transformOrigin: "38px 37px" }}
            animate={reduced ? undefined : { scaleY: [1, 1, 0.08, 1] }}
            transition={
              reduced
                ? undefined
                : {
                    duration: 4.6,
                    times: [0, 0.955, 0.975, 1],
                    repeat: Infinity,
                    ease: "easeInOut",
                  }
            }
          >
            <ellipse cx="26" cy="37" rx="6.8" ry="7.2" fill="#f1dcae" />
            <ellipse cx="50" cy="37" rx="6.8" ry="7.2" fill="#f1dcae" />
            <g
              style={{
                transform:
                  pose === "working"
                    ? "translate(0px, 2.6px)"
                    : "translate(calc(var(--gx, 0) * 3.4px), calc(var(--gy, 0) * 2.4px))",
                transition: "transform 90ms ease-out",
              }}
            >
              <ellipse cx="26" cy="37" rx="2.5" ry="5.6" fill="#14181c" />
              <ellipse cx="50" cy="37" rx="2.5" ry="5.6" fill="#14181c" />
              <circle cx="25" cy="34.6" r="0.9" fill="#fff" opacity="0.85" />
              <circle cx="49" cy="34.6" r="0.9" fill="#fff" opacity="0.85" />
            </g>
          </motion.g>
        )}

        {/* Nose, mouth, whiskers */}
        <path d="M35.6 46 L40.4 46 L38 48.8 Z" fill="#c98b7a" />
        <path
          d="M38 48.8 Q36 52.2 32.8 50.6 M38 48.8 Q40 52.2 43.2 50.6"
          className={cn(LINE, "fill-none")}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M19 47 L6 44.5 M19 50 L7 51.5 M57 47 L70 44.5 M57 50 L69 51.5"
          className={cn(LINE, "fill-none")}
          strokeWidth="1"
          strokeLinecap="round"
          opacity="0.7"
        />

        {/* Paws on the edge; tapping in turn while it works. */}
        {[
          { x: 12, delay: 0 },
          { x: 46, delay: 0.16 },
        ].map((paw) => (
          <motion.g
            key={paw.x}
            initial={false}
            animate={
              pose === "working" && !reduced
                ? { y: [0, -3, 0] }
                : { y: pose === "peek" || pose === "asleep" ? 12 : 0 }
            }
            transition={
              pose === "working" && !reduced
                ? {
                    duration: 0.34,
                    repeat: Infinity,
                    delay: paw.delay,
                    ease: "easeInOut",
                  }
                : { duration: reduced ? 0 : 0.2 }
            }
          >
            <rect
              x={paw.x}
              y="56"
              width="18"
              height="12"
              rx="6"
              className={FUR_LIGHT}
            />
            <path
              d={`M${paw.x + 6.5} 58 v4 M${paw.x + 11.5} 58 v4`}
              className={cn(LINE, "fill-none")}
              strokeWidth="1"
              strokeLinecap="round"
              opacity="0.6"
            />
          </motion.g>
        ))}
      </svg>
    </motion.span>
  );
}
