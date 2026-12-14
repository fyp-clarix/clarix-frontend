import type { EventItemCounts } from "@/lib/api";
import {
  ProgressBar,
  type ProgressColors,
} from "@/components/display/progress-bar";
import { cn } from "@/lib/utils";

// Bright greens that read on a dark photo in either theme.
const HERO_COLORS: ProgressColors = {
  from: "#4a8a6f",
  to: "#8fd3b0",
  underway: "rgb(143 211 176 / 0.34)",
  track: "rgb(255 255 255 / 0.1)",
  glow: "rgb(125 196 160 / 0.8)",
};

/**
 * How an event's request items stand: met, underway (something committed or completed) and still open.
 * Counts items, never quantities, so different units are never added together.
 */
export function NeedBar({
  counts,
  labelled = true,
  onImage = false,
  hero = false,
  colors,
  className,
}: {
  counts: EventItemCounts;
  labelled?: boolean;
  onImage?: boolean;
  /** The home slider's large bar: thicker, glowing, with light flowing along the met and underway parts. */
  hero?: boolean;
  /** Overrides the bar's colours (defaults: the theme's progress tokens; the hero's own bright greens on a photo). */
  colors?: ProgressColors;
  className?: string;
}) {
  const total = counts.met + counts.underway + counts.open;
  const pct = (n: number) => (total ? (n / total) * 100 : 0);
  const label = total
    ? `${counts.met} items met, ${counts.underway} underway, ${counts.open} still open`
    : "No items requested yet";

  return (
    <div className={cn("grid gap-1.5", className)}>
      <ProgressBar
        done={pct(counts.met)}
        underway={pct(counts.underway)}
        size={hero ? "hero" : "sm"}
        glow={hero}
        grow={hero}
        label={label}
        colors={
          hero
            ? { ...HERO_COLORS, ...colors }
            : onImage
              ? { track: "rgb(255 255 255 / 0.2)", ...colors }
              : colors
        }
        className={hero ? "backdrop-blur-sm" : undefined}
      />
      {labelled && (
        <p
          className={cn(
            "flex flex-wrap gap-x-3 gap-y-0.5 text-xs",
            hero ? "text-white/85" : "text-muted-foreground",
          )}
          aria-hidden="true"
        >
          {total ? (
            <>
              <span>
                <b className="font-mono font-semibold tabular-nums">
                  {counts.met}
                </b>{" "}
                met
              </span>
              <span>
                <b className="font-mono font-semibold tabular-nums">
                  {counts.underway}
                </b>{" "}
                underway
              </span>
              <span>
                <b className="font-mono font-semibold tabular-nums">
                  {counts.open}
                </b>{" "}
                still open
              </span>
            </>
          ) : (
            "No items requested yet"
          )}
        </p>
      )}
    </div>
  );
}
