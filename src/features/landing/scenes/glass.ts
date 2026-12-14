import { frameClock, isMobile, lerp, pixelRatio, rhex, ss } from "../lib/math";
import { pointer, pointerActive } from "../lib/pointer";
import { C } from "../theme";
import { role } from "../three/helpers";
import type { Scene, SceneContext } from "./types";

type Token = {
  lane: number;
  pos: number;
  speed: number;
  amt: number;
  hash: string;
  sz: number;
  ph: number;
};

const STAGES = [
  { c: C.brass, l: "MYR top-up", s: "off-chain" },
  { c: C.ink, l: "Donor wallet", s: "on-chain" },
  { c: C.sage, l: "Recipient wallet", s: "on-chain" },
  { c: C.steel, l: "Cash-out", s: "off-chain" },
  { c: C.clay, l: "Payout", s: "off-chain" },
];
const hexRgb = (h: string) => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
const STAGE_RGB = STAGES.map((s) => hexRgb(s.c));

// "See through every transfer": a frosted pane with a lens over a five-stage money pipeline.
// Only the two wallet stages are on-chain; the ramps and payout are labelled simulated.
export function createGlassScene(stage: HTMLElement, ctx: SceneContext): Scene {
  const glass = role(stage, "glass");
  const lens = role(stage, "lens");
  const cv = role<HTMLCanvasElement>(stage, "flow");
  const g = cv.getContext("2d")!;
  const F = ctx.fonts;
  let lx = window.innerWidth * 0.5;
  let ly = window.innerHeight * 0.6;
  let toks: Token[] = [];
  let vert = isMobile();
  let lanes: number[] = [];
  let nextSpawn = 0;
  let DPR = pixelRatio();
  const newTok = (): Token => ({
    lane: 0,
    pos: 0,
    speed: 0.000028 + Math.random() * 0.00004,
    amt: [50, 75, 100, 120, 250, 300, 500][(Math.random() * 7) | 0],
    hash: rhex(4) + "…" + rhex(4),
    sz: 0.75 + Math.random() * 0.6,
    ph: Math.random() * 6.28,
  });

  function layout() {
    vert = isMobile();
    DPR = pixelRatio();
    cv.width = window.innerWidth * DPR;
    cv.height = window.innerHeight * DPR;
    const n = vert ? 2 : 5;
    lanes = [...Array(n)].map((_, i) =>
      vert ? lerp(0.3, 0.7, i / (n - 1)) : lerp(0.5, 0.86, i / (n - 1)),
    );
    toks = [];
    for (let i = 0; i < (vert ? 3 : 6); i++) {
      const k = newTok();
      k.lane = i % n;
      k.pos = 0.08 + Math.random() * 0.8;
      if (
        !toks.some((o) => o.lane === k.lane && Math.abs(o.pos - k.pos) < 0.22)
      )
        toks.push(k);
    }
  }
  layout();
  const label = (k: Token, s: number) =>
    s === 0
      ? `RM ${k.amt}`
      : s < 3
        ? `${k.amt} USDC`
        : s === 3
          ? `RM ${k.amt}`
          : `RM ${k.amt} paid`;
  const tick = frameClock();

  function render(p: number, t: number) {
    const dt = tick(t);
    const idle = !pointerActive(1800);
    const tx = idle
      ? window.innerWidth * (0.5 + 0.34 * Math.sin(t * 0.00042))
      : pointer.x;
    const ty = idle
      ? window.innerHeight * (0.66 + 0.18 * Math.sin(t * 0.00057))
      : pointer.y;
    lx += (tx - lx) * 0.14;
    ly += (ty - ly) * 0.14;
    const r = lerp(
      vert ? 120 : 190,
      Math.hypot(window.innerWidth, window.innerHeight),
      ss(0.62, 0.95, p),
    );
    glass.style.setProperty("--mx", lx + "px");
    glass.style.setProperty("--my", ly + "px");
    glass.style.setProperty("--r", r + "px");
    lens.style.width = lens.style.height = r * 2 + "px";
    lens.style.transform = `translate(${lx - r}px,${ly - r}px)`;
    lens.style.opacity = String(1 - ss(0.7, 0.9, p));

    const W = window.innerWidth,
      H = window.innerHeight;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, W, H);
    const a0 = vert ? H * 0.3 : W * 0.03;
    const a1 = vert ? H * 0.97 : W * 0.97;
    const bw = (a1 - a0) / 5;
    const axis = (u: number) => a0 + (a1 - a0) * u;
    const top = H * 0.38;
    g.font = `600 11px ${F.mono}`;
    STAGES.forEach((s, i) => {
      const [r1, g1, b1] = STAGE_RGB[i];
      g.fillStyle = `rgba(${r1},${g1},${b1},.07)`;
      if (vert) g.fillRect(0, a0 + bw * i, W, bw);
      else g.fillRect(a0 + bw * i, top, bw, H - top);
      g.strokeStyle = C.line;
      g.lineWidth = 1;
      g.setLineDash([4, 6]);
      g.beginPath();
      if (vert) {
        g.moveTo(0, a0 + bw * i);
        g.lineTo(W, a0 + bw * i);
      } else {
        g.moveTo(a0 + bw * i, top);
        g.lineTo(a0 + bw * i, H);
      }
      g.stroke();
      g.setLineDash([]);
      const lab = `${String(i + 1).padStart(2, "0")} ${s.l.toUpperCase()}`;
      g.fillStyle = s.c;
      if (vert) {
        g.textAlign = "left";
        g.fillText(lab, 16, a0 + bw * i + 16);
        g.fillStyle = C.mute;
        g.fillText(s.s.toUpperCase(), 16, a0 + bw * i + 30);
      } else {
        g.textAlign = "center";
        g.fillText(lab, a0 + bw * (i + 0.5), H * 0.93);
        g.fillStyle = C.mute;
        g.fillText(s.s.toUpperCase(), a0 + bw * (i + 0.5), H * 0.93 + 15);
      }
    });
    // The on-chain bracket covers the two wallet stages only
    g.strokeStyle = C.sage;
    g.lineWidth = 1.5;
    g.fillStyle = C.sage;
    g.beginPath();
    if (vert) {
      const x = W - 14,
        y0 = a0 + bw + 8,
        y1 = a0 + bw * 3 - 8;
      g.moveTo(x - 8, y0);
      g.lineTo(x, y0);
      g.lineTo(x, y1);
      g.lineTo(x - 8, y1);
      g.stroke();
      g.save();
      g.translate(x - 6, (y0 + y1) / 2);
      g.rotate(-Math.PI / 2);
      g.textAlign = "center";
      g.fillText("ON-CHAIN · SEPOLIA", 0, -6);
      g.restore();
    } else {
      const y = H * 0.42,
        x0 = a0 + bw + 10,
        x1 = a0 + bw * 3 - 10;
      g.moveTo(x0, y + 8);
      g.lineTo(x0, y);
      g.lineTo(x1, y);
      g.lineTo(x1, y + 8);
      g.stroke();
      g.textAlign = "center";
      g.fillText("ON-CHAIN · SEPOLIA", (x0 + x1) / 2, y - 8);
    }

    // Cards arrive at random times and speeds; a lane only takes a new card once the last has moved on
    if (t > nextSpawn) {
      const free = lanes
        .map((_, i) => i)
        .filter((i) => !toks.some((o) => o.lane === i && o.pos < 0.25));
      if (free.length && toks.length < (vert ? 6 : 10)) {
        const k = newTok();
        k.lane = free[(Math.random() * free.length) | 0];
        toks.push(k);
      }
      nextSpawn = t + 600 + Math.random() * 2400;
    }
    toks.forEach((k) => (k.pos += k.speed * dt));
    toks = toks.filter((k) => k.pos < 1.04);
    lanes.forEach((_, l) => {
      const lt = toks.filter((k) => k.lane === l).sort((a, b) => b.pos - a.pos);
      for (let i = 1; i < lt.length; i++) {
        if (lt[i - 1].pos - lt[i].pos < 0.13) {
          lt[i].pos = lt[i - 1].pos - 0.13;
          lt[i].speed = Math.min(lt[i].speed, lt[i - 1].speed);
        }
      }
    });
    for (const k of toks) {
      const al = ss(0, 0.03, k.pos) * (1 - ss(1, 1.04, k.pos));
      g.save();
      g.globalAlpha = al;
      const u = k.pos * 5;
      const s = Math.min(4, Math.floor(u));
      const mix = s < 4 ? ss(0.86, 1, u - s) : 0;
      const c0 = STAGE_RGB[s],
        c1 = STAGE_RGB[Math.min(4, s + 1)];
      const col = c0.map((v, i) => Math.round(lerp(v, c1[i], mix))).join(",");
      const w = (vert ? 96 : 132) * k.sz,
        h = (vert ? 38 : 46) * k.sz;
      const cx = vert ? W * lanes[k.lane] : axis(k.pos);
      const cy =
        (vert ? axis(k.pos) : H * lanes[k.lane]) +
        (vert ? 0 : Math.sin(t * 0.0014 + k.ph) * 4);
      const x = cx - w / 2,
        y = cy - h / 2,
        rr = 6;
      g.save();
      g.shadowColor = `rgba(${col},.55)`;
      g.shadowBlur = 22;
      g.fillStyle = `rgb(${col})`;
      g.beginPath();
      g.moveTo(x + rr, y);
      g.arcTo(x + w, y, x + w, y + h, rr);
      g.arcTo(x + w, y + h, x, y + h, rr);
      g.arcTo(x, y + h, x, y, rr);
      g.arcTo(x, y, x + w, y, rr);
      g.closePath();
      g.fill();
      g.restore();
      g.fillStyle = C.ground;
      g.textAlign = "left";
      g.font = `700 ${Math.round(14 * k.sz)}px ${F.mono}`;
      g.fillText(label(k, s), x + 10, y + h * 0.47);
      g.font = `500 ${Math.round(10 * k.sz)}px ${F.mono}`;
      g.globalAlpha = 0.75 * al;
      g.fillText(
        s === 1 || s === 2 ? "0x" + k.hash : "off-chain",
        x + 10,
        y + h * 0.8,
      );
      g.restore();
    }
  }

  return {
    render,
    resize: layout,
    origin: () => null,
    dispose: () => g.clearRect(0, 0, cv.width, cv.height),
  };
}
