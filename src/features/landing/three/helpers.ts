import * as THREE from "three";
import { pixelRatio } from "../lib/math";
import { glowBlending } from "../theme";

// The prototype was tuned on three r149, before colour management and physical light units.
// Turning both back to the old behaviour keeps the palette and lighting identical.
THREE.ColorManagement.enabled = false;
/** Multiply legacy light intensities by this to match r149 brightness. */
export const LIGHT = Math.PI;

export function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function createRenderer(
  host: HTMLElement,
  alpha = false,
): THREE.WebGLRenderer | null {
  if (!hasWebGL()) return null;
  try {
    const r = new THREE.WebGLRenderer({
      antialias: true,
      alpha,
      powerPreference: "high-performance",
    });
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.setPixelRatio(pixelRatio());
    r.setSize(window.innerWidth, window.innerHeight);
    host.appendChild(r.domElement);
    return r;
  } catch {
    return null;
  }
}

export function disposeRenderer(r: THREE.WebGLRenderer) {
  r.dispose();
  r.forceContextLoss();
  r.domElement.remove();
}

/** Frees every geometry, material and texture under root, except the shared halo texture. */
export function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const m of mats) {
      const map = (m as THREE.MeshBasicMaterial).map;
      if (map && map !== halo) map.dispose();
      m.dispose();
    }
  });
}

/** Finds an element by data-role inside a scene's root. */
export function role<T extends HTMLElement = HTMLElement>(
  root: HTMLElement,
  name: string,
): T {
  const el = root.querySelector<T>(`[data-role="${name}"]`);
  if (!el) throw new Error(`Missing [data-role="${name}"]`);
  return el;
}

export const points = (a: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3));
  return g;
};

export const project = (
  cam: THREE.Camera,
  vec: THREE.Vector3,
): [number, number] => {
  const v = vec.clone().project(cam);
  return [
    (v.x * 0.5 + 0.5) * window.innerWidth,
    (-v.y * 0.5 + 0.5) * window.innerHeight,
  ];
};

let halo: THREE.CanvasTexture | null = null;
function haloTexture() {
  if (halo) return halo;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.25, "rgba(255,255,255,.35)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  halo = new THREE.CanvasTexture(c);
  return halo;
}

/** A soft additive glow sprite. */
export function glow(color: string, scale: number) {
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTexture(),
      color,
      blending: glowBlending(),
      transparent: true,
      depthWrite: false,
    }),
  );
  sp.scale.setScalar(scale);
  return sp;
}

export type Label = {
  el: HTMLDivElement;
  pos: THREE.Vector3;
  band?: [number, number];
  /** Opacity set by the scene when the label is not band-driven. */
  o: number;
  manual?: boolean;
};

/** HTML labels pinned to 3D points; styled by data-kind in the landing stylesheet. */
export function createLabels(box: HTMLElement) {
  const items: Label[] = [];
  const v = new THREE.Vector3();
  return {
    add(
      html: string,
      pos: THREE.Vector3,
      kind = "",
      band?: [number, number],
    ): Label {
      const el = document.createElement("div");
      if (kind) el.dataset.kind = kind;
      const span = document.createElement("span");
      span.innerHTML = html;
      el.appendChild(span);
      box.appendChild(el);
      const it: Label = { el, pos, band, o: 0 };
      items.push(it);
      return it;
    },
    update(cam: THREE.Camera, opacity: (it: Label) => number) {
      for (const it of items) {
        v.copy(it.pos).project(cam);
        const o = v.z < 1 && v.z > -1 ? opacity(it) : 0;
        it.el.style.opacity = o.toFixed(3);
        if (o > 0.01) {
          const x = (v.x * 0.5 + 0.5) * window.innerWidth;
          const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
          it.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        }
      }
    },
    dispose() {
      for (const it of items) it.el.remove();
    },
  };
}

/** Reveals headline lines marked data-at once scroll progress passes that value. */
export function toggleLater(stage: HTMLElement, p: number) {
  stage
    .querySelectorAll<HTMLElement>("[data-at]")
    .forEach((e) => e.toggleAttribute("data-on", p >= Number(e.dataset.at)));
}
