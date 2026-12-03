import { cn } from "@/lib/utils";
import type { CSSProperties, ReactNode } from "react";

/** Colours of a progress bar. Any CSS colour; anything left out uses the theme's --progress-* tokens. */
export type ProgressColors = { from?: string; to?: string; underway?: string; track?: string; glow?: string };

const SIZES = { xs: "h-1", sm: "h-1.5", md: "h-2", lg: "h-4", hero: "h-3.5 p-0.5" } as const;
/** How far (in % of the filled part) done blends into underway, so the two never meet at a hard seam. */
const BLEND = 3;

/**
 * Progress toward a target as one bar: what is done (solid, `from` → `to`) flowing into what is underway (lighter),
 * drawn as a single fill so the two blend instead of meeting at a seam. `glow` adds a breathing halo and light that
 * sweeps the whole filled part, done and underway alike. Children are drawn over the track, e.g. a marked portion.
 */
export function ProgressBar({
  done,
  underway = 0,
  size = "sm",
  glow = false,
  grow = false,
  colors,
  label,
  className,
  children,
}: {
  /** 0–100. */
  done: number;
  /** 0–100, after `done`. */
  underway?: number;
  size?: keyof typeof SIZES;
  glow?: boolean;
  /** Grow from empty when first shown. */
  grow?: boolean;
  colors?: ProgressColors;
  /** Read out by screen readers; without it the bar is decorative. */
  label?: string;
  className?: string;
  children?: ReactNode;
}) {
  const d = Math.max(0, Math.min(100, done));
  const u = Math.max(0, Math.min(100 - d, underway));
  const filled = d + u;
  // Where done ends inside the fill, in % of the fill's own width.
  const split = filled ? (d / filled) * 100 : 100;
  const fill =
    u === 0
      ? "linear-gradient(90deg, var(--pb-from), var(--pb-to))"
      : d === 0
        ? "var(--pb-underway)"
        : `linear-gradient(90deg, var(--pb-from) 0%, var(--pb-to) ${Math.max(0, split - BLEND)}%, var(--pb-underway) ${Math.min(100, split + BLEND)}%, var(--pb-underway) 100%)`;

  const vars = {
    "--pb-from": colors?.from ?? "var(--progress-from)",
    "--pb-to": colors?.to ?? "var(--progress-to)",
    "--pb-underway": colors?.underway ?? "var(--progress-underway)",
    "--pb-track": colors?.track ?? "var(--progress-track)",
    "--pb-glow": colors?.glow ?? "var(--progress-glow)",
  } as CSSProperties;

  return (
    <div
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={vars}
      // A glowing bar keeps its halo outside the track, so only the plain bar clips.
      className={cn("relative rounded-full bg-(--pb-track)", SIZES[size], !glow && "overflow-hidden", className)}
    >
      {filled > 0 && (
        <span
          className={cn(
            "relative block h-full overflow-hidden rounded-full transition-[width] duration-700 motion-reduce:transition-none",
            glow && "motion-safe:animate-[need-glow_2.4s_ease-in-out_infinite]",
            grow && "motion-safe:animate-[grow_1.1s_ease-out]",
            glow && grow && "motion-safe:animate-[need-glow_2.4s_ease-in-out_infinite,grow_1.1s_ease-out]",
          )}
          style={{ width: `${filled}%`, background: fill }}
        >
          {glow && (
            <span className="absolute inset-y-0 left-0 w-2/5 bg-linear-to-r from-transparent via-white/70 to-transparent motion-safe:animate-[need-flow_2.6s_ease-in-out_infinite] motion-reduce:hidden" />
          )}
        </span>
      )}
      {children}
    </div>
  );
}
