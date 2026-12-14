import type { FlowLink, FlowNode, Point, RGB } from "./flow-graph";

// How the Flow's parts are drawn on its canvas: soft coloured light that adds up, with a white core. Glows are drawn
// once per colour and reused, so the animation stays smooth.

const WHITE: RGB = [255, 255, 255];
const TURN = Math.PI * 2;
export const rgba = ([r, g, b]: RGB, a: number) =>
  `rgba(${r | 0},${g | 0},${b | 0},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

/** Parses "#rrggbb" or "rgb(r, g, b)" into numbers; falls back to a mid grey. */
export function toRGB(css: string): RGB {
  const value = css.trim();
  if (/^#[0-9a-f]{6}$/i.test(value))
    return [0, 2, 4].map((i) =>
      Number.parseInt(value.slice(1 + i, 3 + i), 16),
    ) as RGB;
  const parts = value.match(/\d+(\.\d+)?/g);
  return parts && parts.length >= 3
    ? (parts.slice(0, 3).map(Number) as RGB)
    : [128, 140, 148];
}

export const along = (l: FlowLink, t: number): Point => {
  const u = 1 - t;
  return [0, 1].map(
    (k) =>
      u * u * u * l.p0[k] +
      3 * u * u * t * l.c1[k] +
      3 * u * t * t * l.c2[k] +
      t * t * t * l.p3[k],
  ) as Point;
};

const glows = new Map<string, HTMLCanvasElement>();
function glowOf(rgb: RGB) {
  const key = rgb.join();
  let glow = glows.get(key);
  if (!glow) {
    glow = document.createElement("canvas");
    glow.width = glow.height = 128;
    const ctx = glow.getContext("2d")!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [stop, a] of [
      [0, 1],
      [0.2, 0.62],
      [0.45, 0.24],
      [0.7, 0.07],
      [1, 0],
    ])
      g.addColorStop(stop, rgba(rgb, a));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    glows.set(key, glow);
  }
  return glow;
}

function bloom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rgb: RGB,
  a: number,
) {
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(glowOf(rgb), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

/** A link as a bundle of fine fibres, shading from one party's colour into the next; busier links have more. */
export function paintLink(
  ctx: CanvasRenderingContext2D,
  l: FlowLink,
  from: RGB,
  to: RGB,
) {
  const g = ctx.createLinearGradient(l.p0[0], 0, l.p3[0], 0);
  const a = (l.records ? 0.5 : 0.17) * l.on;
  g.addColorStop(0, rgba(from, a * 0.75));
  g.addColorStop(1, rgba(to, a));
  const fibres = l.records
    ? Math.min(5, 1 + Math.round(Math.log2(1 + l.records)))
    : 1;
  ctx.lineWidth = 1;
  ctx.strokeStyle = g;
  for (let i = 0; i < fibres; i++) {
    const spread = (i - (fibres - 1) / 2) * 7;
    ctx.beginPath();
    ctx.moveTo(...l.p0);
    ctx.bezierCurveTo(
      l.c1[0],
      l.c1[1] + spread,
      l.c2[0],
      l.c2[1] + spread,
      ...l.p3,
    );
    ctx.stroke();
  }
}

/** One record's light: a white core in a coloured halo, with a short tail. */
export function paintLight(
  ctx: CanvasRenderingContext2D,
  l: FlowLink,
  t: number,
  rgb: RGB,
  size: number,
  on: number,
) {
  const steps = 6;
  let [x, y] = along(l, Math.max(0, t - 0.13));
  ctx.lineCap = "round";
  for (let i = 1; i <= steps; i++) {
    const next = along(l, Math.max(0, t - 0.13 * (1 - i / steps)));
    ctx.strokeStyle = rgba(rgb, (i / steps) * 0.7 * on);
    ctx.lineWidth = size * 1.5 * (i / steps);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(...next);
    ctx.stroke();
    [x, y] = next;
  }
  bloom(ctx, x, y, size * 7, rgb, 0.6 * on);
  bloom(ctx, x, y, size * 3.6, WHITE, 0.75 * on);
  ctx.fillStyle = rgba(WHITE, on);
  ctx.beginPath();
  ctx.arc(x, y, size, 0, TURN);
  ctx.fill();
}

function outline(ctx: CanvasRenderingContext2D, n: FlowNode, r: number) {
  ctx.beginPath();
  if (n.kind === "payout")
    ctx.roundRect(n.x - r, n.y - r, r * 2, r * 2, r * 0.35);
  else if (n.kind === "missions") {
    for (let i = 0; i < 6; i++)
      ctx.lineTo(
        n.x + r * 1.08 * Math.cos((i * TURN) / 6),
        n.y + r * 1.08 * Math.sin((i * TURN) / 6),
      );
    ctx.closePath();
  } else ctx.arc(n.x, n.y, r, 0, TURN);
}

/** A party, with its own shape and colour. `time` (seconds) turns the rings; hold it still for reduced motion. */
export function paintNode(
  ctx: CanvasRenderingContext2D,
  n: FlowNode,
  time: number,
) {
  const { on } = n;
  const h = Math.min(2.6, n.heat);
  ctx.globalCompositeOperation = "lighter";
  bloom(ctx, n.x, n.y, n.r * 2.1 + h * 13, n.rgb, (0.4 + h * 0.15) * on);
  ctx.globalCompositeOperation = "source-over";

  outline(ctx, n, n.r);
  ctx.fillStyle = rgba(n.kind === "event" ? WHITE : n.rgb, on);
  ctx.fill();
  ctx.lineWidth = n.kind === "event" ? 4 : 2;
  ctx.strokeStyle = rgba(n.kind === "event" ? n.rgb : WHITE, on);
  ctx.stroke();

  if (n.kind === "organization" || n.kind === "event") {
    ctx.fillStyle = rgba(n.kind === "event" ? n.rgb : WHITE, on);
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r * 0.34, 0, TURN);
    ctx.fill();
  }
  ctx.strokeStyle = rgba(n.rgb, 0.6 * on);
  ctx.lineWidth = 1.2;
  if (n.kind === "donors") {
    ctx.setLineDash([3, 6]);
    ctx.lineDashOffset = -time * 7;
    outline(ctx, n, n.r + 8);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (n.kind === "missions") {
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r + 10, 0, TURN);
    ctx.stroke();
    for (const turn of [0, 0.5]) {
      const angle = time * 0.7 + turn * TURN;
      const [x, y] = [
        n.x + (n.r + 10) * Math.cos(angle),
        n.y + (n.r + 10) * Math.sin(angle),
      ];
      bloom(ctx, x, y, 8, n.rgb, 0.7 * on);
      ctx.fillStyle = rgba(WHITE, on);
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, TURN);
      ctx.fill();
    }
  }
}
