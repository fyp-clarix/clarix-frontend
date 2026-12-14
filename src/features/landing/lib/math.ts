// Small numeric helpers shared by the landing scenes.

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Smoothstep: 0 below a, 1 above b, eased in between. */
export const ss = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const rhex = (n: number) => {
  let s = "";
  for (let i = 0; i < n; i++) s += "0123456789abcdef"[(Math.random() * 16) | 0];
  return s;
};

/** Seeded random generator so generated streets and networks look the same on every load. */
export const mulberry = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** SHA-256 hex in the browser; a simple FNV fallback where crypto.subtle is unavailable (plain http). */
export async function sha256Hex(s: string): Promise<string> {
  if (crypto.subtle) {
    const b = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(s),
    );
    return [...new Uint8Array(b)]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
  }
  let h = 0x811c9dc5;
  let o = "";
  for (let k = 0; k < 8; k++) {
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i) + k;
      h = Math.imul(h, 16777619) >>> 0;
    }
    o += h.toString(16).padStart(8, "0");
  }
  return o;
}

export const shortHash = (h: string) =>
  "0x" + h.slice(0, 6) + "…" + h.slice(-4);

export const isMobile = () => window.innerWidth < 760;
export const pixelRatio = () => Math.min(1.75, window.devicePixelRatio || 1);

/** Returns a function that turns a frame timestamp into a capped delta in ms. */
export function frameClock() {
  let last = 0;
  return (t: number) => {
    const dt = last ? Math.min(50, t - last) : 16;
    last = t;
    return dt;
  };
}
