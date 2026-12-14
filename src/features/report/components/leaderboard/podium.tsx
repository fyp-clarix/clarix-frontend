"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import type { LeaderboardEntry } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  isPlace,
  MEDAL,
  scoreOf,
  type Place,
  type Sort,
} from "../../lib/leaderboard";
import { Crown, Medal } from "./medal";

// Left to right: second, first, third. The plinth heights and the avatar sizes give first place the stage.
const ORDER: Place[] = [2, 1, 3];
const PLINTH: Record<Place, string> = {
  1: "h-36 sm:h-44",
  2: "h-24 sm:h-32",
  3: "h-18 sm:h-24",
};
const AVATAR: Record<Place, number> = { 1: 88, 2: 68, 3: 68 };
const DELAY: Record<Place, string> = { 1: "320ms", 2: "160ms", 3: "0ms" };

/**
 * The first three on a podium: metallic rings and plinths, a medal each and a crown on the winner. With ties, each
 * entry sits on the plinth of its shared rank's position in the top three. Each one opens its details.
 */
export function Podium({
  entries,
  sort,
  onOpen,
  selfIds,
}: {
  entries: LeaderboardEntry[];
  sort: Sort;
  onOpen: (e: LeaderboardEntry) => void;
  selfIds: string[];
}) {
  const top = entries.slice(0, 3);
  return (
    <ol
      className="grid grid-cols-[repeat(3,minmax(0,1fr))] items-end gap-2 sm:gap-5"
      aria-label="Top three"
    >
      {ORDER.map((slot) => {
        const e = top[slot - 1];
        if (!e) return <li key={slot} aria-hidden="true" />;
        const place = isPlace(e.rank) ? e.rank : slot;
        const m = MEDAL[place];
        const score = scoreOf(e, sort);
        return (
          <li key={e.id} className="flex min-w-0 flex-col items-center">
            <button
              type="button"
              onClick={() => onOpen(e)}
              aria-label={`Place ${e.rank}: ${e.name}, ${score.value} ${score.unit}. Show details`}
              className="group flex w-full flex-col items-center gap-2 rounded-md pb-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              <span className="relative flex flex-col items-center">
                {slot === 1 && (
                  <Crown className="mb-1 h-6 w-11 motion-safe:animate-[crown-bob_3s_ease-in-out_infinite] sm:h-7 sm:w-12" />
                )}
                {/* Glow behind the winner, then the metallic ring around the picture. */}
                <span
                  className="absolute inset-x-0 bottom-0 m-auto size-[120%] rounded-full blur-2xl"
                  style={{ background: m.glow }}
                  aria-hidden="true"
                />
                <span
                  className="relative rounded-full p-[3px] shadow-lg transition-transform duration-300 group-hover:-translate-y-1"
                  style={{
                    background: `conic-gradient(from 210deg, ${m.from}, ${m.via}, ${m.to}, ${m.via}, ${m.from})`,
                  }}
                >
                  <span className="block rounded-full bg-background p-[2px]">
                    <EntityAvatar
                      url={e.pictureUrl}
                      id={e.id}
                      name={e.name}
                      size={AVATAR[slot]}
                      kind={
                        e.kind === "ORGANIZATION" ? "organization" : undefined
                      }
                      className="rounded-full"
                    />
                  </span>
                </span>
                <Medal
                  place={place}
                  size={38}
                  className="relative -mt-5 drop-shadow"
                />
              </span>
              <span className="grid w-full justify-items-center gap-0.5 px-1 text-center">
                <span
                  className={cn(
                    "line-clamp-2 leading-tight font-semibold break-words",
                    slot === 1
                      ? "text-base sm:text-lg"
                      : "text-sm sm:text-base",
                  )}
                >
                  {e.name}
                  {selfIds.includes(e.id) && (
                    <span className="ml-1.5 align-middle font-mono text-[10px] tracking-[0.12em] text-primary uppercase">
                      You
                    </span>
                  )}
                </span>
                <span className="font-mono text-[9.5px] tracking-[0.1em] text-muted-foreground uppercase sm:text-[10.5px] sm:tracking-[0.12em]">
                  {e.kind === "ORGANIZATION" ? "Organization" : "Member"}
                </span>
                <span className="font-heading leading-none font-extrabold tabular-nums">
                  <span
                    className={
                      slot === 1
                        ? "text-4xl sm:text-5xl"
                        : "text-3xl sm:text-4xl"
                    }
                  >
                    {score.value}
                  </span>{" "}
                  <span className="font-mono text-[11px] font-normal text-muted-foreground uppercase">
                    {score.unit}
                  </span>
                </span>
              </span>
            </button>
            {/* The plinth rises in, first place last. */}
            <div
              className={cn(
                "relative w-full overflow-hidden rounded-t-md motion-safe:animate-[podium-rise_700ms_cubic-bezier(.2,.8,.2,1)_both]",
                PLINTH[slot],
              )}
              style={{
                background: `linear-gradient(180deg, ${m.from} 0%, ${m.via} 38%, ${m.to} 100%)`,
                animationDelay: DELAY[slot],
              }}
              aria-hidden="true"
            >
              <span className="absolute inset-x-0 top-0 h-2 bg-white/35" />
              <span className="absolute inset-0 bg-[repeating-linear-gradient(115deg,transparent_0_14px,rgba(255,255,255,0.12)_14px_16px)]" />
              <span
                className="absolute inset-x-0 top-3 text-center font-[family-name:var(--font-stencil)] text-5xl leading-none font-extrabold sm:text-6xl"
                style={{ color: m.text, opacity: 0.55 }}
              >
                {e.rank}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
