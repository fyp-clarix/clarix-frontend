import Lenis from "lenis";
import { clamp, ease } from "./math";
import { trackPointer } from "./pointer";
import { createAgentsScene } from "../scenes/agents";
import { createChainScene } from "../scenes/chain";
import { createGlassScene } from "../scenes/glass";
import { createHeroScene } from "../scenes/hero-stack";
import { createMapScene } from "../scenes/map";
import type { Scene, SceneContext } from "../scenes/types";
import { canvasFonts, LANDING_READY, setPalette } from "../theme";

type Factory = (stage: HTMLElement, ctx: SceneContext) => Scene | null;
type World = {
  el: HTMLElement;
  stage: HTMLElement;
  ring: HTMLElement;
  scene: Scene | null;
  originFrom: () => [number, number] | null;
  iris: number;
  p: number;
  rect?: DOMRect;
};

const FACTORIES: Record<string, Factory> = {
  map: createMapScene,
  agents: createAgentsScene,
  chain: createChainScene,
  glass: createGlassScene,
};
/** Still-frame progress per world when the viewer prefers reduced motion. */
const STILL: Record<string, number> = {
  map: 0.5,
  agents: 0.8,
  chain: 0.4,
  glass: 0.3,
};

/**
 * Starts the landing page: the hero stack, every pinned world, smooth scrolling and the iris
 * transitions. Returns a cleanup that removes everything, so React can stop and restart it
 * (Strict Mode, and Next's Activity keeping a hidden route around).
 */
export function startLanding(
  root: HTMLElement,
  opts: { onAgentsEnter?: () => void; dark?: boolean } = {},
): () => void {
  // Every scene reads the palette while it is built and as it renders.
  setPalette(opts.dark ?? true);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.toggleAttribute("data-rm", reducedMotion);
  const ctx: SceneContext = {
    fonts: canvasFonts(),
    reducedMotion,
    onAgentsEnter: opts.onAgentsEnter,
  };
  const stopPointer = trackPointer();

  const heroEl = root.querySelector<HTMLElement>("[data-hero]")!;
  let hero: Scene | null = null;
  try {
    hero = createHeroScene(heroEl);
  } catch (e) {
    console.error(e);
  }

  const worlds: World[] = [];
  root.querySelectorAll<HTMLElement>("[data-world]").forEach((el, i) => {
    const stage = el.querySelector<HTMLElement>('[data-role="stage"]')!;
    const ring = el.querySelector<HTMLElement>('[data-role="ring"]')!;
    let scene: Scene | null = null;
    try {
      scene = FACTORIES[el.dataset.world!]?.(stage, ctx) ?? null;
    } catch (e) {
      console.error(e);
    }
    stage.toggleAttribute("data-nogl", !scene);
    el.style.zIndex = String(i + 2);
    // Each world's iris opens from a point in the scene before it
    const prev = worlds[i - 1];
    const originFrom =
      i === 0
        ? () => hero?.origin() ?? null
        : () => prev?.scene?.origin() ?? null;
    worlds.push({ el, stage, ring, scene, originFrom, iris: 0, p: 0 });
  });

  const onResize = () => {
    hero?.resize();
    worlds.forEach((w) => w.scene?.resize());
    if (reducedMotion) renderStill();
  };
  window.addEventListener("resize", onResize);

  function renderStill() {
    const t = performance.now();
    hero?.render(0, t + 1e5, true);
    worlds.forEach((w) =>
      w.scene?.render(STILL[w.el.dataset.world!] ?? 0.5, t, true),
    );
  }

  let raf = 0;
  let lenis: Lenis | null = null;
  let fontsCancelled = false;

  if (reducedMotion) {
    if (document.fonts)
      document.fonts.ready.then(() => !fontsCancelled && renderStill());
    else renderStill();
  } else {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    const loop = (t: number) => {
      lenis?.raf(t);
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      worlds.forEach((w, i) => {
        const r = w.el.getBoundingClientRect();
        const s = -r.top;
        const last = i === worlds.length - 1;
        w.rect = r;
        w.iris = clamp(s / vh);
        w.p = clamp((s - vh) / (r.height - (last ? 2 : 3) * vh));
      });
      if (
        hero &&
        (worlds[0]?.iris ?? 0) < 1 &&
        heroEl.getBoundingClientRect().bottom > 0
      )
        hero.render(0, t);
      worlds.forEach((w, i) => {
        const covered = (worlds[i + 1]?.iris ?? 0) >= 1;
        w.stage.toggleAttribute("data-shut", w.iris <= 0);
        if (w.iris < 1) {
          let o = w.originFrom();
          if (!o || !isFinite(o[0]) || !isFinite(o[1])) o = [vw / 2, vh / 2];
          const ox = clamp(o[0], 0, vw),
            oy = clamp(o[1], 0, vh);
          const R =
            Math.hypot(Math.max(ox, vw - ox), Math.max(oy, vh - oy)) *
            ease(w.iris);
          w.stage.style.clipPath = `circle(${R.toFixed(1)}px at ${ox.toFixed(1)}px ${oy.toFixed(1)}px)`;
          w.ring.style.width = w.ring.style.height = 2 * R + "px";
          w.ring.style.transform = `translate(${ox - R}px,${oy - R}px)`;
          w.ring.style.opacity = String(
            w.iris > 0 ? Math.min(1, (1 - w.iris) * 1.4) : 0,
          );
        } else if (w.stage.style.clipPath !== "none") {
          w.stage.style.clipPath = "none";
          w.ring.style.opacity = "0";
        }
        if (
          w.scene &&
          w.iris > 0 &&
          !covered &&
          w.rect!.top < vh &&
          w.rect!.bottom > 0
        )
          w.scene.render(w.p, t);
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  // The splash waits for this before it opens onto the page.
  document.documentElement.dataset.landingReady = "1";
  window.dispatchEvent(new Event(LANDING_READY));

  return () => {
    fontsCancelled = true;
    cancelAnimationFrame(raf);
    lenis?.destroy();
    window.removeEventListener("resize", onResize);
    stopPointer();
    hero?.dispose();
    worlds.forEach((w) => {
      w.scene?.dispose();
      w.stage.style.clipPath = "";
      w.stage.removeAttribute("data-shut");
      w.el.style.zIndex = "";
    });
  };
}
