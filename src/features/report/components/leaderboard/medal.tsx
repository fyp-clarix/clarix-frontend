import { MEDAL, type Place } from "../../lib/leaderboard";

/** A medal with its ribbon and the place engraved: gold, silver or bronze. */
export function Medal({
  place,
  size = 40,
  className,
}: {
  place: Place;
  size?: number;
  className?: string;
}) {
  const m = MEDAL[place];
  const id = `medal-${place}`;
  return (
    <svg
      width={size}
      height={size * 1.25}
      viewBox="0 0 40 50"
      className={className}
      role="img"
      aria-label={`${m.label} medal, place ${place}`}
    >
      <defs>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={m.from} />
          <stop offset="0.55" stopColor={m.via} />
          <stop offset="1" stopColor={m.to} />
        </linearGradient>
      </defs>
      {/* Ribbon */}
      <path d="M11 0h7l4 16h-7z" fill="#9A4638" />
      <path d="M22 0h7l-4 16h-7z" fill="#4A6A5C" />
      {/* Face, rim and engraving */}
      <circle cx="20" cy="32" r="16" fill={`url(#${id}-face)`} />
      <circle
        cx="20"
        cy="32"
        r="12.5"
        fill="none"
        stroke={m.text}
        strokeOpacity="0.35"
        strokeWidth="1"
      />
      <path
        d="M9.5 26a12 12 0 0 1 8-6.5"
        stroke="#fff"
        strokeOpacity="0.6"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      <text
        x="20"
        y="37.5"
        textAnchor="middle"
        fontSize="15"
        fontWeight="800"
        fill={m.text}
        fontFamily="var(--font-big-shoulders), Impact, sans-serif"
      >
        {place}
      </text>
    </svg>
  );
}

/** A small crown for the first place. */
export function Crown({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 28" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="crown-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F4D98B" />
          <stop offset="1" stopColor="#B98A2A" />
        </linearGradient>
      </defs>
      <path
        d="M4 24 2 6l12 9 10-13 10 13 12-9-2 18z"
        fill="url(#crown-gold)"
        stroke="#8F6A1C"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle
        cx="24"
        cy="2.5"
        r="2.2"
        fill="#F4D98B"
        stroke="#8F6A1C"
        strokeWidth="1"
      />
      <circle
        cx="2.5"
        cy="6"
        r="2"
        fill="#F4D98B"
        stroke="#8F6A1C"
        strokeWidth="1"
      />
      <circle
        cx="45.5"
        cy="6"
        r="2"
        fill="#F4D98B"
        stroke="#8F6A1C"
        strokeWidth="1"
      />
      <rect x="4" y="22" width="40" height="4" rx="1" fill="#B98A2A" />
    </svg>
  );
}
