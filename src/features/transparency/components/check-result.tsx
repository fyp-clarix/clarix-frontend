import { cn } from "@/lib/utils";
import {
  CheckIcon,
  ClockIcon,
  WifiOffIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import type { Outcome } from "./merkle-picture";

export const RESULT: Record<
  Exclude<Outcome, "loading">,
  { title: string; body: string; icon: LucideIcon; tone: string }
> = {
  verified: {
    title: "Verified",
    body: "Matches the blockchain.",
    icon: CheckIcon,
    tone: "chart-2",
  },
  mismatch: {
    title: "Doesn't match",
    body: "Differs from the blockchain. Don't rely on it.",
    icon: XIcon,
    tone: "destructive",
  },
  pending: {
    title: "Recording soon",
    body: "Check again in about 10 minutes.",
    icon: ClockIcon,
    tone: "muted-foreground",
  },
  offline: {
    title: "Can't reach it",
    body: "Try again, or check on Etherscan.",
    icon: WifiOffIcon,
    tone: "primary",
  },
  unavailable: {
    title: "Can't check this",
    body: "This record isn't available to check.",
    icon: XIcon,
    tone: "muted-foreground",
  },
};

const RISE = "animate-[check-rise_640ms_cubic-bezier(.16,1,.3,1)_360ms_both]";
const SPARKS = [0, 45, 90, 135, 180, 225, 270, 315];

/** The check's answer. A verified record is stamped, and circles burst from its tick as the stamp lands. */
export function CheckResult({
  outcome,
  still,
}: {
  outcome: Exclude<Outcome, "loading">;
  still: boolean;
}) {
  const { title, body, icon: Icon, tone } = RESULT[outcome];
  const color = `var(--${tone})`;
  const burst = outcome === "verified" && !still;
  return (
    <div className="flex items-center gap-4">
      <span
        className="relative grid size-14 shrink-0 place-items-center"
        style={{ color }}
      >
        {burst && (
          <span
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
          >
            <span className="absolute inset-0 animate-[check-ring_1100ms_cubic-bezier(.16,1,.3,1)_380ms] rounded-full opacity-0 bg-current" />
            <span className="absolute inset-0 animate-[check-ring_1300ms_cubic-bezier(.16,1,.3,1)_540ms] rounded-full opacity-0 border-2 border-current" />
            {SPARKS.map((angle) => (
              <span
                key={angle}
                className="absolute inset-0 grid place-items-center"
                style={{ transform: `rotate(${angle}deg)` }}
              >
                <span className="size-1.5 animate-[check-spark_1000ms_cubic-bezier(.16,1,.3,1)_420ms] rounded-full opacity-0 bg-current" />
              </span>
            ))}
          </span>
        )}
        <span
          className={cn(
            "relative grid size-14 place-items-center rounded-full",
            !still &&
              "animate-[check-pop_620ms_cubic-bezier(.3,1.35,.5,1)_240ms_both]",
          )}
          style={{ background: color }}
        >
          <Icon
            className={cn(
              "size-7 text-background",
              burst &&
                "[&_path]:animate-[check-draw_420ms_ease-out_460ms_both] [&_path]:[stroke-dasharray:24]",
            )}
            strokeWidth={2.6}
            aria-hidden="true"
          />
        </span>
      </span>
      <span className="relative">
        <span
          className={cn(
            "block w-fit font-heading text-[2.6rem] leading-none font-extrabold uppercase",
            outcome === "verified" &&
              "-rotate-3 rounded-md border-[3px] border-current px-2.5 pt-1 pb-0.5",
            !still &&
              (outcome === "verified"
                ? "animate-[check-stamp_520ms_both]"
                : RISE),
          )}
          style={{ color }}
        >
          {title}
        </span>
        {/* The stamp says it all; the other answers need their next step. */}
        {outcome !== "verified" && (
          <span className={cn("mt-1.5 block text-[15px]", !still && RISE)}>
            {body}
          </span>
        )}
      </span>
    </div>
  );
}
