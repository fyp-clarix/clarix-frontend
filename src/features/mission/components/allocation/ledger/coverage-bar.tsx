"use client";

import { insideSirius } from "@/lib/copilot-screen";
import { EntityAvatar } from "@/components/display/entity-avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { CheckCheckIcon, ClockIcon, PlusIcon, TruckIcon } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { useElementWidth } from "../../../hooks/use-element-width";
import {
  amount,
  draftStripes,
  toNumber,
  ZERO,
  type BoardOrg,
  type Portion,
} from "../../../lib/allocation-board";

// Below this width a stretch has no room for its organization's picture.
const FITS_PICTURE = 30;

const STATE_WORD = {
  elsewhere: "covered by other means",
  completed: "delivered",
  committed: "on the way",
  proposing: "proposed, waiting for an answer",
} as const;

const STATE_ICON = {
  completed: CheckCheckIcon,
  committed: TruckIcon,
  proposing: ClockIcon,
} as const;

/** One organization's pieces of one state, drawn as one stretch of the bar. */
type Segment = {
  key: string;
  kind: Portion["kind"];
  org?: BoardOrg;
  value: bigint;
};

function segmentsOf(portions: Portion[]): Segment[] {
  const segments: Segment[] = [];
  for (const p of portions) {
    const last = segments.at(-1);
    if (last && last.kind === p.kind && last.org?.org.id === p.org?.org.id)
      last.value += p.value;
    else
      segments.push({
        key: `${p.org?.org.id ?? "other"}|${p.kind}`,
        kind: p.kind,
        org: p.org,
        value: p.value,
      });
  }
  return segments;
}

type CoverageBarProps = {
  portions: Portion[];
  target: bigint;
  /** What is still short: the empty part after the pieces. */
  short: bigint;
  unit: string;
  /** The organization to keep lit; the others dim. */
  lens: string | null;
  onHoverOrg: (orgId: string | null) => void;
  /** What a pointed-at proposal would add: drawn faint and pulsing over the empty part. */
  ghost?: { value: bigint; color: string } | null;
  /** What "+" on the empty part opens; without it the empty part is not a button. */
  allocate?: (close: () => void) => ReactNode;
};

/**
 * One request item as a tall bar that fills from the left: a stretch per organization and state, the organization's
 * picture in its middle (solid once delivered, striped while on the way; proposals still waiting are not drawn). Hovering a stretch says who and how much; the stretches themselves do nothing. The empty part
 * carries the "+" that opens the one allocate popover. When a picture doesn't fit, "+N" lists everyone.
 */
export function CoverageBar({
  portions,
  target,
  short,
  unit,
  lens,
  onHoverOrg,
  ghost,
  allocate,
}: CoverageBarProps) {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const width = useElementWidth(element);
  const [listing, setListing] = useState(false);
  const [adding, setAdding] = useState(false);
  // The stretch under the pointer, for the tip above the bar.
  const [tip, setTip] = useState<string | null>(null);

  const segments = segmentsOf(portions);
  const filled = portions.reduce((a, p) => a + p.value, ZERO);
  const scale = toNumber(filled > target ? filled : target) || 1;
  const share = (v: bigint) => toNumber(v) / scale;
  const hidden = segments.filter(
    (s) => s.org && share(s.value) * width < FITS_PICTURE,
  ).length;
  // Where each stretch's middle is, for its tip.
  const middles = new Map<string, number>();
  let run = 0;
  for (const s of segments) {
    middles.set(s.key, run + share(s.value) / 2);
    run += share(s.value);
  }
  const tipped = segments.find((s) => s.key === tip);

  return (
    <div className="relative flex min-w-0 items-center gap-2">
      {tipped && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full z-10 mb-1.5 -translate-x-1/2 rounded-sm border border-border bg-popover px-2 py-1 text-[11.5px] whitespace-nowrap text-popover-foreground shadow-md"
          style={{ left: `${(middles.get(tipped.key) ?? 0) * width}px` }}
        >
          <span className="font-semibold">
            {tipped.org?.org.name ?? "Other means"}
          </span>{" "}
          <span className="font-mono tabular-nums">
            {amount(tipped.value, unit)}
          </span>{" "}
          <span className="text-muted-foreground">
            {STATE_WORD[tipped.kind]}
          </span>
        </span>
      )}
      <div
        ref={setElement}
        className="relative flex h-10 min-w-0 flex-1 overflow-hidden rounded-md border border-foreground/15 bg-muted"
        role="group"
        aria-label={`${amount(filled, unit)} of ${amount(target, unit)} covered`}
      >
        {segments.map((s) => {
          const color = s.org?.color ?? "var(--muted-foreground)";
          const fill: CSSProperties =
            // Solid is delivered; striped is committed and on the way.
            s.kind !== "completed" && s.kind !== "elsewhere"
              ? draftStripes(color)
              : {
                  backgroundColor:
                    s.kind === "elsewhere"
                      ? `color-mix(in oklab, ${color} 45%, var(--card))`
                      : color,
                };
          return (
            <span
              key={s.key}
              role="img"
              aria-label={`${s.org?.org.name ?? "Covered by other means"}: ${amount(s.value, unit)} ${STATE_WORD[s.kind]}`}
              onPointerEnter={() => {
                if (s.org) onHoverOrg(s.org.org.id);
                setTip(s.key);
              }}
              onPointerLeave={() => {
                onHoverOrg(null);
                setTip(null);
              }}
              className={cn(
                // Each stretch grows in from nothing, so the bar fills as the request opens.
                "flex h-full min-w-[3px] shrink-0 items-center justify-center overflow-hidden border-r border-card/80 transition-opacity motion-safe:animate-[grow_0.7s_cubic-bezier(0.22,1,0.36,1)]",
                lens && lens !== s.org?.org.id && "opacity-20",
              )}
              style={{ width: `${share(s.value) * 100}%`, ...fill }}
            >
              {s.org && share(s.value) * width >= FITS_PICTURE && (
                <EntityAvatar
                  url={s.org.org.logoUrl}
                  id={s.org.org.id}
                  name={s.org.org.name}
                  size={24}
                  kind="organization"
                  className="rounded-full ring-2 ring-card"
                />
              )}
            </span>
          );
        })}
        {short > ZERO &&
          filled < target &&
          (allocate ? (
            <Popover
              open={adding}
              // Answering Sirius about this popover is not a click away from it.
              onOpenChange={(open, details) => {
                if (!open && insideSirius(details.event)) return;
                setAdding(open);
              }}
            >
              <PopoverTrigger
                aria-label={`Allocate: ${amount(short, unit)} still short`}
                className="group/add grid h-full min-w-0 flex-1 cursor-pointer place-items-center text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-popup-open:bg-foreground/10 data-popup-open:text-foreground"
              >
                <span className="grid size-6 place-items-center rounded-full bg-card shadow-sm transition-transform group-hover/add:scale-125">
                  <PlusIcon className="size-3.5" aria-hidden="true" />
                </span>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-[23rem] max-w-[calc(100vw-2rem)] gap-3 p-4"
              >
                {allocate(() => setAdding(false))}
              </PopoverContent>
            </Popover>
          ) : (
            <span className="h-full flex-1" />
          ))}
        {ghost && (
          // Very light, and pulsing fainter still (Tailwind's own pulse), so it reads as "not yet".
          <span
            className="pointer-events-none absolute inset-y-0 motion-safe:animate-[pulse_1.2s_ease-in-out_infinite]"
            style={{
              left: `${share(filled) * 100}%`,
              width: `${Math.min(share(ghost.value), 1 - share(filled)) * 100}%`,
            }}
            aria-hidden="true"
          >
            <span
              className="block size-full border-x border-foreground/30 opacity-25"
              style={{ backgroundColor: ghost.color }}
            />
          </span>
        )}
        {/* Quarter marks along the bottom edge, as on a measuring jug. */}
        {filled <= target &&
          [25, 50, 75].map((mark) => (
            <span
              key={mark}
              className="pointer-events-none absolute bottom-0 h-1.5 w-px bg-foreground/30"
              style={{ left: `${mark}%` }}
              aria-hidden="true"
            />
          ))}
      </div>

      {hidden > 0 && (
        <Popover open={listing} onOpenChange={setListing}>
          <PopoverTrigger
            aria-label="Everyone covering this item"
            className="shrink-0 rounded-full border border-border bg-card px-1.5 font-mono text-[10.5px] leading-5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            +{hidden}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 gap-1 p-2">
            {segments
              .filter((s) => s.org)
              .map((s) => {
                const Icon = STATE_ICON[s.kind as keyof typeof STATE_ICON];
                return (
                  <p
                    key={s.key}
                    className="flex min-w-0 items-center gap-2 px-2 py-1.5 text-[12px]"
                  >
                    <EntityAvatar
                      url={s.org!.org.logoUrl}
                      id={s.org!.org.id}
                      name={s.org!.org.name}
                      size={18}
                      kind="organization"
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {s.org!.org.name}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums">
                      <Icon
                        className="size-3 text-muted-foreground"
                        aria-label={STATE_WORD[s.kind]}
                      />
                      {amount(s.value, unit)}
                    </span>
                  </p>
                );
              })}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
