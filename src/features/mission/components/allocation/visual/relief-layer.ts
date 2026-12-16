import type {
  CustomLayerInterface,
  CustomRenderMethodInput,
  Map as MapLibreMap,
} from "maplibre-gl";
import * as THREE from "three";
import type {
  Arc,
  Depot,
  ReliefModel,
  Tower,
  Tray,
  Zone,
} from "../../../lib/relief-model";

// The allocation map's 3D layer (2026-12-16, redrawn the same day as a night scene): a three.js scene drawn inside the
// MapLibre map, in the map's own coordinates, light on dark at night, ink on paper by day.
//
// A request is a ring gauge lying on the ground: one ring per item, filled clockwise by each organization's part, with
// a beam of light rising from its middle (taller the less it is covered; red with an item nobody covers, amber part
// covered, teal covered). An organization is a crystal over a six-sided block and capacity band, so the two never look alike. Arcs of light run from an
// organization to each request it gives to. (The model still calls a request a "tray" and an item a "tower".)
//
// There is one picture at every zoom: each place and organization is drawn at a size that follows the zoom and
// shrinks before it would touch a neighbour. The scene's local frame is metres from the event's centre: x east, y up,
// z south.

export type Pick =
  | { type: "zone"; zoneId: string }
  | { type: "tray"; zoneId: string; requestId: string }
  | { type: "tower"; zoneId: string; requestId: string; itemId: string }
  | {
      type: "block";
      zoneId: string;
      requestId: string;
      itemId: string;
      blockKey: string;
      orgId: string | null;
    }
  | { type: "depot"; orgId: string }
  | { type: "arc"; arc: Arc };

/** What to keep lit; everything else dims. Null lights everything. */
export type Focus = {
  orgId?: string;
  itemId?: string;
  requestId?: string;
  zoneId?: string;
} | null;

export type Layers = {
  arcs: boolean;
  untapped: boolean;
  grey: boolean;
  rings: boolean;
};

/** The scene's colours: light on dark at night, ink on paper by day. */
export type Palette = {
  track: string;
  zone: string;
  short: string;
  part: string;
  covered: string;
  amber: string;
  slate: string;
  /** Text, edges and the bright core of a request. */
  ink: string;
  /** The middle of a gauge and an organization's block. */
  hole: string;
  /** Light adds up on a dark map; on a light one it would wash out, so colour is laid over instead. */
  additive: boolean;
};

export const PALETTES: { dark: Palette; light: Palette } = {
  dark: {
    track: "#3d6ac4",
    zone: "#3f7dff",
    short: "#ff5470",
    part: "#ffb23e",
    covered: "#2fe6c0",
    amber: "#ffb23e",
    slate: "#5d6f93",
    ink: "#eaf2ff",
    hole: "#050b1d",
    additive: true,
  },
  light: {
    track: "#a9bbdc",
    zone: "#3f7dff",
    short: "#e11d48",
    part: "#e08a00",
    covered: "#0d9488",
    amber: "#e08a00",
    slate: "#8a96ab",
    ink: "#14254d",
    hole: "#ffffff",
    additive: false,
  },
};

const EARTH = 40075016.686;
const RAD = Math.PI / 180;
const TOP = Math.PI / 2;

// Sizes are in screen pixels at scale 1: each group is scaled by the metres one pixel covers.
const RING_IN = 11;
const RING_GAP = 2.4;
const RINGS_SPAN = 30;
const DEPOT_R = 22;
const CRYSTAL_Y = 20;
const MIN_SCALE = 0.3;
const MAX_SCALE = 3.4;
const PLINTH_R = 9;
const SEGMENTS = 30;

const ease = (t: number) => 1 - (1 - t) ** 3;
const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

type RequestNode = {
  tray: Tray;
  group: THREE.Group;
  /** Local to the zone, in pixels. */
  at: THREE.Vector3;
  beam: number;
  pulse: THREE.Mesh | null;
};

type ZoneNode = {
  zone: Zone;
  origin: THREE.Vector3;
  group: THREE.Group;
  nodes: RequestNode[];
  /** Pixels at scale 1. */
  radius: number;
  /** Metres to the nearest other zone or depot. */
  room: number;
  scale: number;
  shown: number;
};

type DepotNode = {
  depot: Depot;
  origin: THREE.Vector3;
  group: THREE.Group;
  crystal: THREE.Object3D;
  rings: THREE.Object3D[];
  pulse: THREE.Mesh | null;
  room: number;
  scale: number;
  shown: number;
};

/** Every arc from one organization to one request, drawn as one. */
type Bundle = { arcs: Arc[]; color: string; proposed: boolean; share: number };

type Dimmable = THREE.Mesh & {
  userData: { on: THREE.Material; off: THREE.Material; pick?: Pick };
};

export class ReliefLayer implements CustomLayerInterface {
  readonly id = "relief-3d";
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;

  private map!: MapLibreMap;
  private renderer!: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly matrix = new THREE.Matrix4();
  private readonly frame = new THREE.Matrix4();
  private origin = { x: 0, y: 0, scale: 1 };
  private zones: ZoneNode[] = [];
  private depots: DepotNode[] = [];
  private links: Arc[] = [];
  private bundles: Bundle[] = [];
  private arcMesh: THREE.Mesh | null = null;
  private arcCurves: (THREE.QuadraticBezierCurve3 | null)[] = [];
  private readonly materials = new Map<string, THREE.Material>();
  private readonly timed: THREE.ShaderMaterial[] = [];
  private halo: THREE.Texture | null = null;
  private pickables: THREE.Object3D[] = [];
  private dimmables: Dimmable[] = [];
  private focus: Focus = null;
  private layers: Layers = {
    arcs: true,
    untapped: true,
    grey: true,
    rings: true,
  };
  private started = 0;
  private last = 0;
  private lastZoom = -1;
  private disposed = false;

  /** id → element, positioned every frame. Ids: tray:, depot:. */
  readonly labels = new Map<string, HTMLElement>();

  constructor(
    private model: ReliefModel,
    private readonly pal: Palette,
    private readonly still: boolean,
  ) {}

  // ── MapLibre ──────────────────────────────────────────────────────────────

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({
      canvas: map.getCanvas(),
      context: gl,
      antialias: true,
    });
    this.renderer.autoClear = false;
    this.build();
    this.started = performance.now();
  }

  render(_gl: unknown, args: CustomRenderMethodInput) {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;
    const time = (now - this.started) / 1000;

    const main = (
      args as { defaultProjectionData?: { mainMatrix: ArrayLike<number> } }
    ).defaultProjectionData?.mainMatrix;
    this.matrix
      .fromArray((main ?? args.modelViewProjectionMatrix) as number[])
      .multiply(this.frame);
    this.camera.projectionMatrix.copy(this.matrix);
    this.camera.projectionMatrixInverse.copy(this.matrix).invert();

    const moving = this.update(dt, time);
    for (const m of this.timed) m.uniforms.uTime.value = this.still ? 0 : time;

    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
    this.place();
    // Light always moves; with reduced motion, repaint only while something is settling.
    if (!this.still || moving) this.map.triggerRepaint();
  }

  onRemove() {
    this.dispose();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    for (const m of this.materials.values()) m.dispose();
    this.materials.clear();
    this.halo?.dispose();
    this.renderer?.dispose();
    this.labels.clear();
  }

  // ── What the modal drives ─────────────────────────────────────────────────

  setModel(model: ReliefModel) {
    this.model = model;
    this.clear();
    this.build();
    this.map?.triggerRepaint();
  }

  setFocus(focus: Focus) {
    this.focus = focus;
    for (const mesh of this.dimmables)
      mesh.material = this.lit(mesh.userData.pick)
        ? mesh.userData.on
        : mesh.userData.off;
    this.lastZoom = -1;
    this.map?.triggerRepaint();
  }

  setLayers(layers: Layers) {
    this.layers = layers;
    this.lastZoom = -1;
    this.map?.triggerRepaint();
  }

  /** What is under a point of the map's canvas, in CSS pixels. */
  pick(x: number, y: number): Pick | null {
    const canvas = this.map.getCanvas();
    const nx = (x / canvas.clientWidth) * 2 - 1;
    const ny = 1 - (y / canvas.clientHeight) * 2;
    const inverse = this.camera.projectionMatrixInverse;
    const from = new THREE.Vector3(nx, ny, -1).applyMatrix4(inverse);
    const to = new THREE.Vector3(nx, ny, 1).applyMatrix4(inverse);
    const ray = new THREE.Raycaster(from, to.sub(from).normalize());
    const hit = ray
      .intersectObjects(
        this.pickables.filter((o) => this.visible(o)),
        false,
      )
      .find((h) => h.object.userData.pick);
    // A place is the ground under everything else there: an arc passing over it wins.
    const pick = hit ? (hit.object.userData.pick as Pick) : null;
    if (pick && pick.type !== "zone") return pick;
    if (this.layers.arcs) {
      let best: { arc: Arc; d: number } | null = null;
      const p = new THREE.Vector3();
      this.arcCurves.forEach((curve, i) => {
        if (!curve) return;
        for (let s = 1; s < 14; s++) {
          const at = this.project(curve.getPoint(s / 14, p));
          if (!at) continue;
          const d = Math.hypot(at.x - x, at.y - y);
          if (d < 7 && (!best || d < best.d))
            best = { arc: this.bundles[i].arcs[0], d };
        }
      });
      if (best) return { type: "arc", arc: (best as { arc: Arc }).arc };
    }
    return pick;
  }

  /** Where to fly to see something up close. */
  viewOf(pick: Pick): { center: [number, number]; zoom: number } | null {
    if (pick.type === "arc") return null;
    if (pick.type === "depot") {
      const node = this.depots.find((d) => d.depot.orgId === pick.orgId);
      if (!node) return null;
      return {
        center: [node.depot.lng, node.depot.lat],
        zoom: this.zoomFor(node.room, DEPOT_R * MAX_SCALE),
      };
    }
    const node = this.zones.find((z) => z.zone.id === pick.zoneId);
    if (!node) return null;
    return {
      center: [node.zone.lng, node.zone.lat],
      zoom: this.zoomFor(node.room, node.radius * MAX_SCALE),
    };
  }

  // ── Building ──────────────────────────────────────────────────────────────

  private build() {
    const { model } = this;
    // The local frame: metres from the event's centre.
    const lat = model.center.lat;
    const mx = (model.center.lng + 180) / 360;
    const my =
      (1 - Math.log(Math.tan((lat * RAD) / 2 + Math.PI / 4)) / Math.PI) / 2;
    const scale = 1 / (EARTH * Math.cos(lat * RAD));
    this.origin = { x: mx, y: my, scale };
    this.frame
      .makeTranslation(mx, my, 0)
      .scale(new THREE.Vector3(scale, -scale, scale))
      .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));

    this.zones = model.zones.map((zone) => this.buildZone(zone));
    this.depots = model.depots.map((depot) => this.buildDepot(depot));
    const all = [
      ...this.zones.map((z) => z.origin),
      ...this.depots.map((d) => d.origin),
    ];
    const room = (at: THREE.Vector3) =>
      Math.min(
        ...all.filter((o) => o !== at).map((o) => o.distanceTo(at)),
        400_000,
      );
    for (const z of this.zones) z.room = room(z.origin);
    for (const d of this.depots) d.room = room(d.origin);

    this.links = model.arcs;
    const bundles = new Map<string, Bundle>();
    for (const arc of model.arcs) {
      const key = `${arc.orgId}>${arc.requestId}`;
      const b = bundles.get(key) ?? {
        arcs: [],
        color: this.vivid(arc.color),
        proposed: true,
        share: 0,
      };
      b.arcs.push(arc);
      b.proposed &&= arc.proposed;
      b.share += arc.share;
      bundles.set(key, b);
    }
    this.bundles = [...bundles.values()];
    this.buildArcs();
    this.lastZoom = -1;
  }

  private clear() {
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    for (const node of [...this.zones, ...this.depots])
      this.scene.remove(node.group);
    if (this.arcMesh) this.scene.remove(this.arcMesh);
    this.arcMesh = null;
    this.zones = [];
    this.depots = [];
    this.pickables = [];
    this.dimmables = [];
    // Beam and arc shaders belong to one build; the cached plain materials are kept.
    for (const m of this.timed) m.dispose();
    this.timed.length = 0;
    for (const key of [...this.materials.keys()])
      if (key.startsWith("b:")) this.materials.delete(key);
  }

  private local(lng: number, lat: number) {
    const mx = (lng + 180) / 360;
    const my =
      (1 - Math.log(Math.tan((lat * RAD) / 2 + Math.PI / 4)) / Math.PI) / 2;
    return new THREE.Vector3(
      (mx - this.origin.x) / this.origin.scale,
      0,
      (my - this.origin.y) / this.origin.scale,
    );
  }

  private get blend() {
    return this.pal.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
  }

  /** An organization's colour, made strong enough to stand out on this map. */
  private vivid(hex: string) {
    const c = new THREE.Color(hex);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    const l = this.pal.additive
      ? clamp(hsl.l + 0.18, 0.58, 0.7)
      : clamp(hsl.l, 0.38, 0.5);
    return `#${c.setHSL(hsl.h, clamp(hsl.s * 1.6 + 0.2, 0, 1), l).getHexString()}`;
  }

  /** The request's state colour: an item nobody covers, part covered, or all covered. */
  private stateOf(tray: Tray) {
    return tray.towers.some((t) => t.coverage === 0)
      ? this.pal.short
      : tray.coverage < 1
        ? this.pal.part
        : this.pal.covered;
  }

  /** A plain colour, lit by nothing. */
  private flat(color: string, opacity = 1) {
    const key = `f:${color}:${opacity}`;
    let m = this.materials.get(key);
    if (!m) {
      m = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: opacity < 1,
        opacity,
        depthWrite: false,
      });
      this.materials.set(key, m);
    }
    return m;
  }

  /** Light: added onto whatever is behind it. */
  private glow(color: string, opacity: number) {
    const key = `g:${color}:${opacity}`;
    let m = this.materials.get(key);
    if (!m) {
      m = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity,
        blending: this.blend,
        depthWrite: false,
      });
      this.materials.set(key, m);
    }
    return m;
  }

  /** A soft round glow, for the pool of light under things. */
  private pool(color: string, opacity: number) {
    const key = `h:${color}:${opacity}`;
    let m = this.materials.get(key);
    if (!m) {
      if (!this.halo) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 128;
        const ctx = canvas.getContext("2d")!;
        const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.35, "rgba(255,255,255,0.42)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
        this.halo = new THREE.CanvasTexture(canvas);
      }
      m = new THREE.MeshBasicMaterial({
        map: this.halo,
        color,
        transparent: true,
        opacity,
        blending: this.blend,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.materials.set(key, m);
    }
    return m;
  }

  /** A beam of light: bright at the foot, gone at the top, with a slow shimmer rising through it. */
  private beam(color: string) {
    const key = `b:${color}`;
    let m = this.materials.get(key) as THREE.ShaderMaterial | undefined;
    if (!m) {
      m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: this.blend,
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uTime: { value: 0 },
        },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
          void main(){ float fade = pow(1.0 - vUv.y, 1.7);
            float shimmer = 0.78 + 0.22 * sin(vUv.y * 16.0 - uTime * 2.4);
            gl_FragColor = vec4(uColor, fade * shimmer * 0.85); }`,
      });
      this.materials.set(key, m);
      this.timed.push(m);
    }
    return m;
  }

  private line(color: string) {
    const key = `l:${color}`;
    let m = this.materials.get(key);
    if (!m) {
      m = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.85,
      });
      this.materials.set(key, m);
    }
    return m;
  }

  private add<T extends THREE.Object3D>(
    parent: THREE.Object3D,
    object: T,
    pick?: Pick,
    off?: THREE.Material,
  ) {
    object.frustumCulled = false;
    if (pick) {
      object.userData.pick = pick;
      this.pickables.push(object);
    }
    if (off) {
      const mesh = object as unknown as Dimmable;
      mesh.userData.on = mesh.material as THREE.Material;
      mesh.userData.off = off;
      this.dimmables.push(mesh);
    }
    parent.add(object);
    return object;
  }

  /** A flat ring (or a part of one, clockwise from the top) on the ground. */
  private ring(
    inner: number,
    outer: number,
    from: number,
    share: number,
    material: THREE.Material,
    y: number,
  ) {
    const g = new THREE.RingGeometry(
      inner,
      outer,
      Math.max(8, Math.ceil(64 * share)),
      1,
      TOP - Math.PI * 2 * (from + share),
      Math.PI * 2 * share,
    );
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, material);
    mesh.position.y = y;
    return mesh;
  }

  /** A part of a flat six-sided band, clockwise from its north corner: the organization's counterpart of `ring`. */
  private hex(
    inner: number,
    outer: number,
    from: number,
    share: number,
    material: THREE.Material,
    y: number,
  ) {
    const stops = [from];
    for (
      let k = Math.floor(from * 6 + 1e-9) + 1;
      k < (from + share) * 6 - 1e-9;
      k++
    )
      stops.push(k / 6);
    stops.push(from + share);
    const at = (f: number, r: number) => {
      const k = Math.floor(f * 6 + 1e-9);
      const t = f * 6 - k;
      const a0 = TOP - (k * Math.PI) / 3;
      const a1 = TOP - ((k + 1) * Math.PI) / 3;
      return [
        (Math.cos(a0) * (1 - t) + Math.cos(a1) * t) * r,
        0,
        -(Math.sin(a0) * (1 - t) + Math.sin(a1) * t) * r,
      ];
    };
    const v: number[] = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const a = at(stops[i], inner);
      const b = at(stops[i], outer);
      const c = at(stops[i + 1], inner);
      const d = at(stops[i + 1], outer);
      v.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    const mesh = new THREE.Mesh(g, material);
    mesh.position.y = y;
    return mesh;
  }

  private disc(radius: number, material: THREE.Material, y: number) {
    const g = new THREE.CircleGeometry(radius, 40);
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, material);
    mesh.position.y = y;
    return mesh;
  }

  private buildZone(zone: Zone): ZoneNode {
    const group = new THREE.Group();
    const origin = this.local(zone.lng, zone.lat);
    group.position.copy(origin);
    const zonePick: Pick = { type: "zone", zoneId: zone.id };

    // Each request's own size, then where they sit: one in the middle, more in a sunflower around it.
    const sizes = zone.trays.map((tray) => {
      const n = Math.max(1, tray.towers.length);
      const width = clamp(RINGS_SPAN / n - RING_GAP, 2.2, 6.5);
      return { width, outer: RING_IN + n * (width + RING_GAP) };
    });
    const widest = Math.max(...sizes.map((s) => s.outer), RING_IN + 8);
    const pitch = widest * 2 + 12;
    const k = zone.trays.length;
    const spots = zone.trays.map((_, i) =>
      k === 1
        ? new THREE.Vector3()
        : new THREE.Vector3(
            Math.cos(i * 2.39996) * pitch * 0.62 * Math.sqrt(i + 0.6),
            0,
            Math.sin(i * 2.39996) * pitch * 0.62 * Math.sqrt(i + 0.6),
          ),
    );
    const radius =
      Math.max(...spots.map((s) => s.length()), 0) + widest + (k > 1 ? 10 : 6);

    // The place: a pool of light, and a fine boundary when it holds several requests.
    this.add(
      group,
      this.disc(radius * 1.9, this.pool(this.pal.zone, 0.34), 0.05),
      undefined,
    );
    this.add(group, this.disc(radius, this.flat("#000000", 0), 0.1), zonePick);
    if (k > 1) {
      this.add(
        group,
        this.ring(
          radius - 0.7,
          radius + 0.7,
          0,
          1,
          this.glow(this.pal.zone, 0.7),
          0.3,
        ),
      );
    }

    const nodes = zone.trays.map((tray, i) =>
      this.buildRequest(group, zone, tray, spots[i], sizes[i].width),
    );
    group.scale.setScalar(0.0001);
    this.scene.add(group);
    return {
      zone,
      origin,
      group,
      nodes,
      radius,
      room: 0,
      scale: 1,
      shown: 0,
    };
  }

  /** One request: a ring per item, a beam from the middle. */
  private buildRequest(
    parent: THREE.Group,
    zone: Zone,
    tray: Tray,
    at: THREE.Vector3,
    width: number,
  ): RequestNode {
    const g = new THREE.Group();
    g.position.copy(at);
    const state = this.stateOf(tray);
    const trayPick: Pick = {
      type: "tray",
      zoneId: zone.id,
      requestId: tray.requestId,
    };
    const outer = RING_IN + tray.towers.length * (width + RING_GAP);

    this.add(g, this.disc(outer * 1.7, this.pool(state, 0.5), 0.2));
    this.add(g, this.disc(outer + 2, this.flat("#000000", 0), 0.4), trayPick);
    this.add(g, this.disc(RING_IN - 3, this.flat(this.pal.hole, 0.85), 0.5));

    tray.towers.forEach((tower, i) => {
      const inner = RING_IN + i * (width + RING_GAP);
      this.buildItem(g, zone, tray, tower, inner, inner + width);
    });

    // The beam: taller the less the request is covered.
    const height = 34 + 56 * (1 - tray.coverage);
    const beamGeometry = new THREE.CylinderGeometry(
      0.5,
      RING_IN - 5.5,
      height,
      20,
      1,
      true,
    ).translate(0, height / 2, 0);
    this.add(g, new THREE.Mesh(beamGeometry, this.beam(state)));
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 16, 12),
      this.flat(this.pal.ink),
    );
    core.position.y = 2.4;
    this.add(g, core);
    this.add(g, this.disc(9, this.pool(state, 1), 1.4));

    // Something nobody covers calls for attention.
    let pulse: THREE.Mesh | null = null;
    if (state === this.pal.short) {
      pulse = this.ring(
        outer,
        outer + 2.2,
        0,
        1,
        this.glow(this.pal.short, 0.8).clone(),
        0.35,
      );
      this.add(g, pulse);
    }
    parent.add(g);
    return { tray, group: g, at, beam: height, pulse };
  }

  /** One item: a dim full ring, and each organization's part of it lit, clockwise from the top. */
  private buildItem(
    g: THREE.Group,
    zone: Zone,
    tray: Tray,
    tower: Tower,
    inner: number,
    outer: number,
  ) {
    const ids = {
      zoneId: zone.id,
      requestId: tray.requestId,
      itemId: tower.itemId,
    };
    this.add(
      g,
      this.ring(inner, outer, 0, 1, this.flat(this.pal.track, 0.62), 0.6),
      {
        type: "tower",
        ...ids,
      },
    );
    for (const b of tower.blocks) {
      if (b.share <= 0) continue;
      const color = b.orgId ? this.vivid(b.color) : this.pal.slate;
      // A proposal still waiting is faint; so is help from outside the event.
      const strength =
        b.kind === "proposing" ? 0.38 : b.kind === "elsewhere" ? 0.6 : 1;
      const pick: Pick = {
        type: "block",
        ...ids,
        blockKey: b.key,
        orgId: b.orgId,
      };
      // A hair short at each end, so neighbours read apart.
      const share = Math.max(0.004, b.share - 0.006);
      this.add(
        g,
        this.ring(inner, outer, b.from, share, this.flat(color, strength), 1),
        pick,
        this.flat(color, 0.1),
      );
      this.add(
        g,
        this.ring(
          inner - 1.3,
          outer + 1.3,
          b.from,
          share,
          this.glow(color, 0.32 * strength),
          0.9,
        ),
      );
    }
  }

  private buildDepot(depot: Depot): DepotNode {
    const group = new THREE.Group();
    const origin = this.local(depot.lng, depot.lat);
    group.position.copy(origin);
    const color =
      depot.state === "active"
        ? this.vivid(depot.color)
        : depot.state === "untapped"
          ? this.pal.amber
          : this.pal.slate;
    const pick: Pick = { type: "depot", orgId: depot.orgId };

    this.add(group, this.disc(DEPOT_R * 1.5, this.pool(color, 0.4), 0.1));
    const reach = CRYSTAL_Y + 12;
    this.add(
      group,
      new THREE.Mesh(
        new THREE.CylinderGeometry(
          DEPOT_R - 4,
          DEPOT_R - 4,
          reach,
          6,
        ).translate(0, reach / 2, 0),
        this.flat("#000000", 0),
      ),
      pick,
    );

    // The block it stands on is six-sided, and so is everything around it: a request is always round, with a beam.
    const plinth = new THREE.CylinderGeometry(
      PLINTH_R,
      PLINTH_R + 2.5,
      5,
      6,
    ).translate(0, 2.5, 0);
    this.add(
      group,
      new THREE.Mesh(plinth, this.flat(this.pal.hole, 0.92)),
      pick,
    );
    this.add(
      group,
      new THREE.LineSegments(new THREE.EdgesGeometry(plinth), this.line(color)),
    );
    this.add(group, this.hex(0, PLINTH_R, 0, 1, this.glow(color, 0.3), 5.1));

    // The crystal: the organization itself, hovering and turning.
    const crystal = new THREE.Group();
    crystal.position.y = CRYSTAL_Y;
    const shape = new THREE.OctahedronGeometry(8);
    this.add(
      crystal,
      new THREE.Mesh(shape, this.flat(color, 0.88)),
      pick,
      this.flat(color, 0.12),
    );
    this.add(
      crystal,
      new THREE.LineSegments(
        new THREE.EdgesGeometry(shape),
        this.line(this.pal.ink),
      ),
    );
    this.add(
      crystal,
      new THREE.Mesh(new THREE.OctahedronGeometry(11.5), this.glow(color, 0.2)),
    );
    group.add(crystal);

    // The capacity band: a stretch per category, what is given lit inside, what is still free glowing outside.
    const rings: THREE.Object3D[] = [];
    const n = Math.max(1, depot.sectors.length);
    const gap = n > 1 ? 0.02 : 0;
    depot.sectors.forEach((s, i) => {
      const span = 1 / n - gap;
      const from = i / n;
      rings.push(
        this.hex(
          DEPOT_R - 7,
          DEPOT_R - 3.5,
          from,
          span,
          this.flat(this.pal.track, 0.5),
          0.5,
        ),
      );
      if (s.given > 0)
        rings.push(
          this.hex(
            DEPOT_R - 7,
            DEPOT_R - 3.5,
            from,
            span * s.given,
            this.flat(color),
            0.8,
          ),
        );
      if (s.free > 0)
        rings.push(
          this.hex(
            DEPOT_R - 2,
            DEPOT_R + 1,
            from + span * s.given,
            span * s.free,
            this.glow(depot.state === "none" ? this.pal.slate : color, 0.75),
            0.7,
          ),
        );
    });
    for (const r of rings) this.add(group, r);

    // Stock nobody has asked for yet calls for attention.
    let pulse: THREE.Mesh | null = null;
    if (depot.state === "untapped") {
      pulse = this.hex(
        DEPOT_R + 1,
        DEPOT_R + 3.2,
        0,
        1,
        this.glow(this.pal.amber, 0.8).clone(),
        0.3,
      );
      this.add(group, pulse);
    }

    group.scale.setScalar(0.0001);
    this.scene.add(group);
    return {
      depot,
      origin,
      group,
      crystal,
      rings,
      pulse,
      room: 0,
      scale: 1,
      shown: 0,
    };
  }

  private buildArcs() {
    const n = this.bundles.length;
    this.arcCurves = this.bundles.map(() => null);
    if (!n) return;
    // Each arc is two crossed ribbons, so it has width from every side.
    const verts = n * SEGMENTS * 2 * 6;
    const g = new THREE.BufferGeometry();
    const attribute = (name: string, size: number) =>
      g.setAttribute(
        name,
        new THREE.BufferAttribute(new Float32Array(verts * size), size),
      );
    attribute("position", 3);
    attribute("aAlong", 1);
    attribute("aAcross", 1);
    attribute("aColor", 3);
    attribute("aStyle", 3);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: this.blend,
      uniforms: {
        uTime: { value: 0 },
        uDraw: { value: 0 },
        uMix: { value: this.pal.additive ? 0.6 : 0 },
        uBase: { value: this.pal.additive ? 0.28 : 0.5 },
      },
      vertexShader: `attribute float aAlong; attribute float aAcross; attribute vec3 aColor; attribute vec3 aStyle;
        varying float vAlong; varying float vAcross; varying vec3 vColor; varying vec3 vStyle;
        void main(){ vAlong = aAlong; vAcross = aAcross; vColor = aColor; vStyle = aStyle;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      // x: dashed (a proposal), y: how lit, z: where its pulse of light starts.
      fragmentShader: `uniform float uTime; uniform float uDraw; uniform float uMix; uniform float uBase;
        varying float vAlong; varying float vAcross; varying vec3 vColor; varying vec3 vStyle;
        void main(){ if (vAlong > uDraw) discard;
          float core = 1.0 - smoothstep(0.0, 1.0, abs(vAcross));
          float dash = vStyle.x > 0.5 ? step(0.5, fract(vAlong * 16.0 - uTime * 0.7)) : 1.0;
          float t = fract(vAlong - uTime * 0.32 + vStyle.z);
          float head = smoothstep(0.72, 1.0, t);
          float a = core * (uBase + 1.25 * head) * dash * vStyle.y;
          if (a < 0.01) discard;
          gl_FragColor = vec4(mix(vColor, vec3(1.0), head * uMix), a); }`,
    });
    this.timed.push(material);
    this.arcMesh = new THREE.Mesh(g, material);
    this.arcMesh.frustumCulled = false;
    this.arcMesh.renderOrder = 5;
    this.scene.add(this.arcMesh);
  }

  // ── Every frame ───────────────────────────────────────────────────────────

  private mpp() {
    return (
      (EARTH * Math.cos(this.model.center.lat * RAD)) /
      (512 * 2 ** this.map.getZoom())
    );
  }

  private zoomFor(room: number, pixels: number) {
    // The zoom at which `pixels` of footprint takes up to half the room it has.
    const mpp = (room * 0.5) / pixels;
    const zoom = Math.log2(
      (EARTH * Math.cos(this.model.center.lat * RAD)) / (512 * mpp),
    );
    return clamp(zoom + 0.3, 12.5, 16.5);
  }

  private update(dt: number, time: number) {
    const mpp = this.mpp();
    let moving = false;
    const step = this.still ? 1 : Math.min(1, dt * 7);
    // Bigger as you close in, smaller as you pull away; never onto a neighbour.
    const byZoom = clamp(
      2 ** ((this.map.getZoom() - 10) * 0.5),
      0.9,
      MAX_SCALE,
    );
    const sized = (radius: number, room: number) =>
      clamp(
        Math.min(byZoom, (room * 0.5) / (radius * mpp)),
        MIN_SCALE,
        MAX_SCALE,
      );

    this.zones.forEach((node, i) => {
      const intro = this.still ? 1 : ease(clamp((time - i * 0.06) / 1.1, 0, 1));
      if (intro < 1) moving = true;
      node.shown = intro;
      const goal = sized(node.radius, node.room);
      node.scale += (goal - node.scale) * step;
      if (Math.abs(goal - node.scale) > 0.004) moving = true;
      node.group.scale.setScalar(Math.max(0.0001, mpp * node.scale * intro));
      // It turns into place as it arrives.
      node.group.rotation.y = (1 - intro) * -1.8;
      for (const request of node.nodes)
        if (request.pulse) {
          const t = this.still ? 0.35 : (time * 0.6) % 1;
          request.pulse.scale.setScalar(1 + t * 1.5);
          (request.pulse.material as THREE.MeshBasicMaterial).opacity =
            0.8 * (1 - t);
        }
    });
    this.depots.forEach((node, i) => {
      const s = node.depot.state;
      node.group.visible =
        (s !== "untapped" || this.layers.untapped) &&
        (s !== "none" || this.layers.grey);
      const intro = this.still
        ? 1
        : ease(clamp((time - 0.3 - i * 0.05) / 1.1, 0, 1));
      if (intro < 1) moving = true;
      node.shown = intro;
      const goal = sized(DEPOT_R, node.room);
      node.scale += (goal - node.scale) * step;
      if (Math.abs(goal - node.scale) > 0.004) moving = true;
      node.group.scale.setScalar(Math.max(0.0001, mpp * node.scale * intro));
      if (!this.still) {
        node.crystal.rotation.y = time * 0.7 + i;
        node.crystal.position.y = CRYSTAL_Y + Math.sin(time * 1.4 + i) * 1.6;
      }
      for (const r of node.rings) r.visible = this.layers.rings;
      if (node.pulse) {
        const t = this.still ? 0.35 : (time * 0.6 + 0.4) % 1;
        node.pulse.scale.setScalar(1 + t * 1.5);
        (node.pulse.material as THREE.MeshBasicMaterial).opacity =
          0.8 * (1 - t);
      }
    });

    const zoom = this.map.getZoom();
    if (moving || zoom !== this.lastZoom) {
      this.lastZoom = zoom;
      this.layArcs(mpp);
    }
    if (this.arcMesh) {
      this.arcMesh.visible = this.layers.arcs;
      const m = this.arcMesh.material as THREE.ShaderMaterial;
      m.uniforms.uDraw.value = this.still
        ? 1
        : ease(clamp((time - 0.8) / 1.2, 0, 1));
      if (m.uniforms.uDraw.value < 1) moving = true;
    }
    return moving;
  }

  /** A point of a request, given in the request's own pixels, in the scene. */
  private worldOf(
    zone: ZoneNode,
    request: RequestNode,
    y: number,
    mpp: number,
    out: THREE.Vector3,
  ) {
    return out
      .copy(request.at)
      .setY(y)
      .multiplyScalar(mpp * zone.scale * zone.shown)
      .add(zone.origin);
  }

  private lit(pick?: Pick) {
    const f = this.focus;
    if (!f || !pick) return true;
    if (pick.type === "arc") return true;
    if (pick.type === "depot") {
      if (f.orgId) return f.orgId === pick.orgId;
      // Lit when it gives to what is in focus.
      return this.links.some(
        (a) =>
          a.orgId === pick.orgId &&
          (!f.itemId || a.itemId === f.itemId) &&
          (!f.requestId || a.requestId === f.requestId) &&
          (!f.zoneId || a.zoneId === f.zoneId),
      );
    }
    if (f.orgId) {
      if (pick.type === "block") return pick.orgId === f.orgId;
      return true;
    }
    if (f.itemId) return "itemId" in pick && pick.itemId === f.itemId;
    if (f.requestId)
      return "requestId" in pick && pick.requestId === f.requestId;
    if (f.zoneId) return pick.zoneId === f.zoneId;
    return true;
  }

  private arcLit(a: Arc) {
    const f = this.focus;
    if (!f) return true;
    return (
      (!f.orgId || a.orgId === f.orgId) &&
      (!f.itemId || a.itemId === f.itemId) &&
      (!f.requestId || a.requestId === f.requestId) &&
      (!f.zoneId || a.zoneId === f.zoneId)
    );
  }

  /** Lay every arc from its organization's crystal to the middle of the request it gives to. */
  private layArcs(mpp: number) {
    if (!this.arcMesh) return;
    const g = this.arcMesh.geometry;
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    const along = g.getAttribute("aAlong") as THREE.BufferAttribute;
    const across = g.getAttribute("aAcross") as THREE.BufferAttribute;
    const color = g.getAttribute("aColor") as THREE.BufferAttribute;
    const style = g.getAttribute("aStyle") as THREE.BufferAttribute;
    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const side = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const c = new THREE.Color();
    let v = 0;
    const put = (
      p: THREE.Vector3,
      t: number,
      s: number,
      alpha: number,
      dash: number,
      seed: number,
    ) => {
      pos.setXYZ(v, p.x, p.y, p.z);
      along.setX(v, t);
      across.setX(v, s);
      color.setXYZ(v, c.r, c.g, c.b);
      style.setXYZ(v, dash, alpha, seed);
      v += 1;
    };

    this.bundles.forEach((bundle, i) => {
      const first = bundle.arcs[0];
      const depot = this.depots.find((d) => d.depot.orgId === first.orgId);
      const zone = this.zones.find((z) => z.zone.id === first.zoneId);
      const request = zone?.nodes.find(
        (n) => n.tray.requestId === first.requestId,
      );
      if (!depot || !zone || !request || !depot.group.visible) {
        this.arcCurves[i] = null;
        for (let k = 0; k < SEGMENTS * 12; k++)
          put(from.set(0, 0, 0), 2, 0, 0, 0, 0);
        return;
      }
      this.worldOf(zone, request, 3, mpp, to);
      from.copy(depot.origin);
      from.y = CRYSTAL_Y * mpp * depot.scale * depot.shown;
      const span = from.distanceTo(to);
      const lift = Math.max(span * 0.3, 40 * mpp);
      const mid = a.addVectors(from, to).multiplyScalar(0.5);
      mid.y = Math.max(from.y, to.y) + lift;
      const curve = new THREE.QuadraticBezierCurve3(
        from.clone(),
        mid.clone(),
        to.clone(),
      );
      this.arcCurves[i] = curve;
      const width = (1.6 + 3.2 * Math.min(1, bundle.share)) * mpp;
      c.set(bundle.color);
      const alpha = bundle.arcs.some((x) => this.arcLit(x))
        ? bundle.proposed
          ? 0.6
          : 1
        : 0.05;
      const dash = bundle.proposed ? 1 : 0;
      const seed = (i * 0.37) % 1;
      side.subVectors(to, from).setY(0).normalize().cross(up).normalize();
      for (let s = 0; s < SEGMENTS; s++) {
        const t0 = s / SEGMENTS;
        const t1 = (s + 1) / SEGMENTS;
        curve.getPoint(t0, a);
        curve.getPoint(t1, b);
        for (const axis of [side, up]) {
          const a0 = a.clone().addScaledVector(axis, -width);
          const a1 = a.clone().addScaledVector(axis, width);
          const b0 = b.clone().addScaledVector(axis, -width);
          const b1 = b.clone().addScaledVector(axis, width);
          put(a0, t0, -1, alpha, dash, seed);
          put(a1, t0, 1, alpha, dash, seed);
          put(b0, t1, -1, alpha, dash, seed);
          put(a1, t0, 1, alpha, dash, seed);
          put(b1, t1, 1, alpha, dash, seed);
          put(b0, t1, -1, alpha, dash, seed);
        }
      }
    });
    pos.needsUpdate = true;
    along.needsUpdate = true;
    across.needsUpdate = true;
    color.needsUpdate = true;
    style.needsUpdate = true;
  }

  private visible(o: THREE.Object3D) {
    for (let at: THREE.Object3D | null = o; at; at = at.parent)
      if (!at.visible) return false;
    return true;
  }

  private project(p: THREE.Vector3) {
    const e = this.matrix.elements;
    const w = e[3] * p.x + e[7] * p.y + e[11] * p.z + e[15];
    if (w <= 0) return null;
    const x = (e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12]) / w;
    const y = (e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]) / w;
    const canvas = this.map.getCanvas();
    return {
      x: (x * 0.5 + 0.5) * canvas.clientWidth,
      y: (0.5 - y * 0.5) * canvas.clientHeight,
    };
  }

  private readonly sizes = new WeakMap<
    HTMLElement,
    { key: string; w: number; h: number }
  >();

  /**
   * Move every label to its anchor on screen. An organization's picture always shows; a request's ID hides when it
   * would sit on a picture or on the ID of a request drawn larger.
   */
  private place() {
    const mpp = this.mpp();
    const p = new THREE.Vector3();
    const canvas = this.map.getCanvas();
    const taken: [number, number, number, number][] = [];
    const put = (
      el: HTMLElement | undefined,
      at: THREE.Vector3 | null,
      large: boolean,
      always = false,
    ) => {
      if (!el) return;
      const s = at && this.project(at);
      const on =
        !!s &&
        s.x > -80 &&
        s.y > -40 &&
        s.x < canvas.clientWidth + 80 &&
        s.y < canvas.clientHeight + 40;
      if (!on) {
        el.style.display = "none";
        return;
      }
      const level = large ? "2" : "0";
      el.dataset.level = level;
      el.style.display = "block";
      const key = `${level}:${el.textContent?.length ?? 0}`;
      let size = this.sizes.get(el);
      if (!size || size.key !== key) {
        size = { key, w: el.offsetWidth, h: el.offsetHeight };
        this.sizes.set(el, size);
      }
      const box: [number, number, number, number] = [
        s!.x - size.w / 2 - 2,
        s!.y - size.h / 2 - 1,
        s!.x + size.w / 2 + 2,
        s!.y + size.h / 2 + 1,
      ];
      if (
        !always &&
        taken.some(
          (t) =>
            box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1],
        )
      ) {
        el.style.display = "none";
        return;
      }
      taken.push(box);
      el.style.transform = `translate(-50%, -50%) translate(${s!.x.toFixed(1)}px, ${s!.y.toFixed(1)}px)`;
    };

    for (const node of this.depots) {
      p.copy(node.origin);
      p.y = (CRYSTAL_Y + 21) * mpp * node.scale * node.shown;
      put(
        this.labels.get(`depot:${node.depot.orgId}`),
        node.group.visible && node.shown > 0.5 ? p : null,
        node.scale > 1.05,
        true,
      );
    }
    for (const node of [...this.zones].sort((a, b) => b.scale - a.scale)) {
      const on = node.shown > 0.5;
      for (const request of node.nodes)
        put(
          this.labels.get(`tray:${request.tray.requestId}`),
          on ? this.worldOf(node, request, request.beam + 9, mpp, p) : null,
          node.scale > 1.05,
        );
    }
  }
}
