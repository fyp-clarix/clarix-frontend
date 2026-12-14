import { cn } from "@/lib/utils";

/** A lighter tint of a circle's colour, for the lines, glows and signs drawn straight on the ground. */
export const tint = (color: string) =>
  `color-mix(in oklab, ${color} var(--proof-tint), white)`;

/**
 * One circle of the tree. It appears (`shown`), fills with its colour once its hash is known (`lit`), and breathes while
 * it is the one being checked (`checking`).
 */
export function MerkleNode({
  x,
  y,
  r,
  known,
  color,
  shown,
  lit,
  checking,
  appear = 0,
  delay = 0,
  still,
  dashed,
}: {
  x: number;
  y: number;
  r: number;
  known: boolean;
  color: string;
  shown: boolean;
  lit: boolean;
  checking: boolean;
  appear?: number;
  delay?: number;
  still: boolean;
  dashed?: boolean;
}) {
  const ease = "cubic-bezier(.22,.9,.3,1)";
  return (
    <g transform={`translate(${x} ${y})`}>
      {[1.5, 2.1].map((size, i) => (
        <g
          key={size}
          style={{
            opacity: checking ? 1 : 0,
            transition: still ? "none" : "opacity 500ms ease",
          }}
        >
          <circle
            r={r * size}
            fill={tint(color)}
            opacity={0.2 - i * 0.07}
            className={cn(
              !still &&
                "motion-safe:animate-[check-breathe_1.7s_ease-in-out_infinite_alternate]",
            )}
            style={{
              animationPlayState: checking ? "running" : "paused",
              animationDelay: `${i * 140}ms`,
            }}
          />
        </g>
      ))}
      <g
        style={{
          transform: `scale(${shown ? 1 : 0})`,
          opacity: shown ? 1 : 0,
          transition:
            still || !shown
              ? "none"
              : `transform 520ms ${ease} ${appear}ms, opacity 260ms ease ${appear}ms`,
        }}
      >
        <circle
          r={r}
          fill="var(--proof-node)"
          stroke="var(--proof-line)"
          strokeWidth={1.5}
          strokeDasharray={dashed ? "4 4" : undefined}
        />
        {known && (
          <g
            style={{
              transform: `scale(${lit ? 1 : 0})`,
              transition:
                still || !shown ? "none" : `transform 560ms ${ease} ${delay}ms`,
            }}
          >
            <circle
              r={r}
              fill={color}
              stroke="var(--proof-ink)"
              strokeWidth={Math.min(2, r * 0.12)}
              style={{
                transition: still ? "none" : `fill 600ms ease ${delay}ms`,
              }}
            />
            <circle r={r * 0.2} fill="var(--proof-ink)" />
          </g>
        )}
      </g>
    </g>
  );
}

/** A branch from a child up to its parent: a faint line that grows with the tree, then a lit one with a white light. */
export function MerkleBranch({
  from,
  to,
  color,
  shown,
  lit,
  appear,
  delay = 0,
  still,
  strong,
}: {
  from: { x: number; y: number };
  to: { x: number; y: number };
  color: string;
  shown: boolean;
  lit: boolean;
  appear: number;
  delay?: number;
  still: boolean;
  strong: boolean;
}) {
  const mid = (from.y + to.y) / 2;
  const line = {
    d: `M${from.x},${from.y} C${from.x},${mid} ${to.x},${mid} ${to.x},${to.y}`,
    pathLength: 1,
    fill: "none",
    strokeLinecap: "round" as const,
  };
  return (
    <g>
      <path
        {...line}
        stroke="var(--proof-line)"
        strokeWidth={1.5}
        strokeDasharray="1 1.1"
        style={{
          strokeDashoffset: shown ? 0 : 1.05,
          transition:
            still || !shown
              ? "none"
              : `stroke-dashoffset 520ms ease-in-out ${appear}ms`,
        }}
      />
      <path
        {...line}
        stroke={tint(color)}
        strokeWidth={strong ? 3.5 : 2.5}
        strokeDasharray="1 1.1"
        style={{
          strokeDashoffset: lit ? 0 : 1.05,
          transition:
            still || !shown
              ? "none"
              : `stroke-dashoffset 620ms ease-in-out, stroke 600ms ease ${delay}ms`,
        }}
      />
      {!still && (
        <path
          {...line}
          stroke="#fff"
          strokeWidth={strong ? 4.5 : 3}
          strokeDasharray="0.07 2"
          style={{
            strokeDashoffset: lit ? -1.08 : 0.08,
            transition: shown ? "stroke-dashoffset 680ms ease-in-out" : "none",
          }}
        />
      )}
    </g>
  );
}
