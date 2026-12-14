import * as THREE from "three";
import { BOR, PEN, samplePoly, type LonLat } from "../lib/geo";
import {
  clamp,
  frameClock,
  isMobile,
  lerp,
  mulberry,
  pixelRatio,
  ss,
} from "../lib/math";
import { C, glowBlending, isDark } from "../theme";
import {
  createLabels,
  createRenderer,
  disposeObject,
  disposeRenderer,
  glow,
  LIGHT,
  points,
  project,
  role,
  toggleLater,
  type Label,
} from "../three/helpers";
import type { Scene } from "./types";

type Pt = [number, number];
type Path = { pts: Pt[]; cum: number[]; len: number };
type Vehicle = {
  P: Path;
  mesh: THREE.Group;
  mat: THREE.ShaderMaterial;
  lead: boolean;
  d: number;
  speed: number;
  stop: number;
  wait: number;
};

// "Every need has a place": chase a relief truck to PPS SK Manik Urai, then pull back through
// converging trucks, vans and boats to Kuala Krai, Kelantan and all of Malaysia.
// The street level is abstract and generated; only the place names are real.
export function createMapScene(stage: HTMLElement): Scene | null {
  const R = createRenderer(role(stage, "gl"));
  if (!R) return null;
  const mob = isMobile();
  const DPR = pixelRatio();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.ground);
  const cam = new THREE.PerspectiveCamera(
    38,
    window.innerWidth / window.innerHeight,
    0.001,
    40000,
  );
  cam.up.set(0, 0, 1);
  scene.add(new THREE.HemisphereLight(C.sky, C.floor, 1.1 * LIGHT));
  const dl = new THREE.DirectionalLight(0xffffff, 0.6 * LIGHT);
  dl.position.set(-1, -2, 3);
  scene.add(dl);

  // World units: 1 = 0.01° (about 1.1 km), centred on Manik Urai.
  const K = 100;
  const O: LonLat = [102.08, 5.4];
  const V = (lon: number, lat: number, z = 0) =>
    new THREE.Vector3((lon - O[0]) * K, (lat - O[1]) * K, z);
  const sampleV = (
    poly: LonLat[],
    st: number,
    box?: [number, number, number, number],
  ) => {
    const out: number[] = [];
    samplePoly(
      poly,
      st,
      (lo, la) => {
        const v = V(lo, la);
        out.push(v.x, v.y, 0);
      },
      box,
    );
    return out;
  };
  const dotMat = (s: number) =>
    new THREE.PointsMaterial({
      color: C.mute,
      size: s * DPR,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
  const countryMat = dotMat(1.7);
  const fineMat = dotMat(1.6);
  const microMat = dotMat(1.6);
  scene.add(
    new THREE.Points(
      points([
        ...sampleV(PEN, mob ? 0.15 : 0.1),
        ...sampleV(BOR, mob ? 0.15 : 0.1),
      ]),
      countryMat,
    ),
  );
  scene.add(
    new THREE.Points(
      points(sampleV(PEN, mob ? 0.022 : 0.014, [101.2, 102.9, 4.6, 6.35])),
      fineMat,
    ),
  );
  scene.add(
    new THREE.Points(
      points(
        sampleV(PEN, mob ? 0.006 : 0.004, [
          O[0] - 0.32,
          O[0] + 0.32,
          O[1] - 0.3,
          O[1] + 0.3,
        ]),
      ),
      microMat,
    ),
  );

  // Street level: roads, river, flood extent, buildings
  const rnd = mulberry(11);
  const ang = 0.22;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const rot = (x: number, y: number): Pt => [x * ca - y * sa, x * sa + y * ca];
  const toR = (x: number, y: number): Pt => [x * ca + y * sa, -x * sa + y * ca];
  const river = (x: number) => -0.42 + 0.18 * Math.sin(1.4 * x) + 0.1 * x;
  const g = 0.16;
  const E = 1.8;
  const roadO: Record<number, number> = {};
  for (let i = -11; i <= 11; i++)
    roadO[i] = i * g + (i === 0 ? 0 : (rnd() - 0.5) * 0.03);
  const roadPos: number[] = [];
  for (let i = -11; i <= 11; i++) {
    const o = roadO[i];
    const a = rot(o, -E),
      b = rot(o, E),
      c = rot(-E, o),
      d = rot(E, o);
    roadPos.push(
      a[0],
      a[1],
      0.001,
      b[0],
      b[1],
      0.001,
      c[0],
      c[1],
      0.001,
      d[0],
      d[1],
      0.001,
    );
  }
  const roadMat = new THREE.LineBasicMaterial({
    color: C.mute,
    transparent: true,
    opacity: 0.5,
  });
  scene.add(new THREE.LineSegments(points(roadPos), roadMat));
  const asphalt = new THREE.MeshBasicMaterial({
    color: C.asphalt,
    transparent: true,
  });
  const rw = 0.022;
  for (let i = -11; i <= 11; i++) {
    const o = roadO[i];
    (
      [
        [0, o, 2 * E, rw],
        [o, 0, rw, 2 * E],
      ] as const
    ).forEach(([x, y, w, h]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), asphalt);
      const r = rot(x, y);
      m.position.set(r[0], r[1], 0.0004);
      m.rotation.z = ang;
      scene.add(m);
    });
  }
  const ribbon = (
    fn: (x: number) => number,
    x0: number,
    x1: number,
    w: number,
    z: number,
  ) => {
    const p: number[] = [];
    const idx: number[] = [];
    let n = 0;
    for (let x = x0; x <= x1 + 1e-6; x += 0.04) {
      const y = fn(x);
      const dy = (fn(x + 0.01) - fn(x - 0.01)) / 0.02;
      const l = Math.hypot(1, dy);
      const nx = -dy / l,
        ny = 1 / l;
      p.push(
        x + (nx * w) / 2,
        y + (ny * w) / 2,
        z,
        x - (nx * w) / 2,
        y - (ny * w) / 2,
        z,
      );
      if (n) {
        const a = (n - 1) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      n++;
    }
    const gg = points(p);
    gg.setIndex(idx);
    return gg;
  };
  const floodMat = new THREE.MeshBasicMaterial({
    color: C.sage,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });
  scene.add(new THREE.Mesh(ribbon(river, -2, 2, 0.55, 0.0006), floodMat));
  const riverMat = new THREE.MeshBasicMaterial({
    color: C.sage,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  scene.add(new THREE.Mesh(ribbon(river, -2, 2, 0.07, 0.0012), riverMat));
  const bMat = new THREE.MeshLambertMaterial({
    color: C.building,
    transparent: true,
  });
  const bMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    bMat,
    1600,
  );
  let bc = 0;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 0, 1),
    ang,
  );
  for (let i = -11; i < 11; i++) {
    for (let j = -11; j < 11; j++) {
      if (i === 0 && j === 0) continue;
      const k = 1 + ((rnd() * 3) | 0);
      for (let n = 0; n < k && bc < 1600; n++) {
        const x0 = roadO[i] + 0.02,
          x1 = roadO[i + 1] - 0.02,
          y0 = roadO[j] + 0.02,
          y1 = roadO[j + 1] - 0.02;
        const lx = lerp(x0, x1, 0.15 + rnd() * 0.7),
          ly = lerp(y0, y1, 0.15 + rnd() * 0.7);
        const [x, y] = rot(lx, ly);
        if (Math.abs(y - river(x)) < 0.16 || Math.hypot(x, y) > E) continue;
        const w = 0.022 + rnd() * 0.03,
          d = 0.022 + rnd() * 0.03,
          h = 0.008 + rnd() * rnd() * 0.06;
        m4.compose(
          new THREE.Vector3(x, y, h / 2),
          q,
          new THREE.Vector3(w, d, h),
        );
        bMesh.setMatrixAt(bc++, m4);
      }
    }
  }
  bMesh.count = bc;
  scene.add(bMesh);

  // The relief centre, glowing, in the block between roads 0 and 1
  const cx0 = (roadO[0] + roadO[1]) / 2;
  const SC = rot(cx0, cx0);
  const brassLine = new THREE.LineBasicMaterial({
    color: C.alert,
    transparent: true,
  });
  const rect = (
    [
      [-0.055, -0.045],
      [0.055, -0.045],
      [0.055, 0.045],
      [-0.055, 0.045],
    ] as const
  ).map(([x, y]) => {
    const r = rot(x + cx0, y + cx0);
    return new THREE.Vector3(r[0], r[1], 0.002);
  });
  scene.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(rect),
      brassLine,
    ),
  );
  const sMat = new THREE.MeshLambertMaterial({
    color: C.alert,
    transparent: true,
    emissive: new THREE.Color(C.glowAlert),
    emissiveIntensity: isDark() ? 0.35 : 0.5,
  });
  (
    [
      [-0.02, 0.012, 0.05, 0.026],
      [0.026, -0.014, 0.034, 0.02],
    ] as const
  ).forEach(([x, y, w, h]) => {
    const r = rot(x + cx0, y + cx0);
    const mm = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, h), sMat);
    mm.position.set(r[0], r[1], h / 2);
    mm.rotation.z = ang;
    scene.add(mm);
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: C.glowAlert,
    transparent: true,
    opacity: isDark() ? 0.22 : 0.35,
    blending: glowBlending(),
    depthWrite: false,
  });
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.03, 0.6, 16, 1, true),
    beamMat,
  );
  beam.rotation.x = Math.PI / 2;
  beam.position.set(SC[0], SC[1], 0.3);
  scene.add(beam);
  const ppsGlow = glow(C.glowAlert, isDark() ? 0.22 : 0.3);
  ppsGlow.position.set(SC[0], SC[1], 0.04);
  scene.add(ppsGlow);
  const pulseMat = new THREE.MeshBasicMaterial({
    color: C.alert,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const pulse = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), pulseMat);
  pulse.position.set(SC[0], SC[1], 0.003);
  scene.add(pulse);

  // Vehicles and the routes flowing ahead of them
  const Z = 0.0016;
  const dens = (p2: Pt[]): Path => {
    const out: Pt[] = [p2[0]];
    for (let i = 1; i < p2.length; i++) {
      const a = p2[i - 1],
        b = p2[i];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.ceil(d / 0.008));
      for (let k = 1; k <= n; k++)
        out.push([
          a[0] + ((b[0] - a[0]) * k) / n,
          a[1] + ((b[1] - a[1]) * k) / n,
        ]);
    }
    const cum = [0];
    for (let i = 1; i < out.length; i++)
      cum.push(
        cum[i - 1] +
          Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]),
      );
    return { pts: out, cum, len: cum[cum.length - 1] };
  };
  const at = (P: Path, d: number) => {
    let lo = 0,
      hi = P.cum.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (P.cum[m] < d) lo = m;
      else hi = m;
    }
    const a = P.pts[lo],
      b = P.pts[hi];
    const seg = P.cum[hi] - P.cum[lo] || 1;
    const f = clamp((d - P.cum[lo]) / seg);
    return {
      x: a[0] + (b[0] - a[0]) * f,
      y: a[1] + (b[1] - a[1]) * f,
      h: Math.atan2(b[1] - a[1], b[0] - a[0]),
    };
  };
  const W = (a: Pt[]) => a.map(([x, y]) => rot(x, y));
  const routeMat = (col: string) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uHead: { value: 0 },
        uTime: { value: 0 },
        uOp: { value: 1 },
        uColor: { value: new THREE.Color(col) },
      },
      // aShow 0: a stretch another route already draws. aShared 1: a stretch others also drive, so it stays drawn
      // behind this route's vehicle instead of being used up.
      vertexShader: `attribute float aDist,aShow,aShared;varying float vD,vS,vH;void main(){vD=aDist;vS=aShow;vH=aShared;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float uHead,uTime,uOp;uniform vec3 uColor;varying float vD,vS,vH;
void main(){if(vS<.5||(vD<uHead&&vH<.5))discard;float dash=step(.42,fract((vD-uTime*.00016)*55.));float tail=max(smoothstep(uHead,uHead+.025,vD),step(.5,vH));gl_FragColor=vec4(uColor,(.28+.72*dash)*uOp*tail);}`,
    });
  const pathRibbon = (
    P: Path,
    w: number,
    show: Float32Array,
    shared: Float32Array,
  ) => {
    const pos: number[] = [],
      dist: number[] = [],
      idx: number[] = [];
    P.pts.forEach((p, i) => {
      const a = P.pts[Math.max(0, i - 1)],
        b = P.pts[Math.min(P.pts.length - 1, i + 1)];
      const dx = b[0] - a[0],
        dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      const nx = ((-dy / l) * w) / 2,
        ny = ((dx / l) * w) / 2;
      pos.push(p[0] + nx, p[1] + ny, Z, p[0] - nx, p[1] - ny, Z);
      dist.push(P.cum[i], P.cum[i]);
      if (i) {
        const k = (i - 1) * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    });
    const gg = new THREE.BufferGeometry();
    gg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    gg.setAttribute("aDist", new THREE.Float32BufferAttribute(dist, 1));
    const twice = (a: Float32Array) =>
      new THREE.Float32BufferAttribute(
        Array.from(a).flatMap((v) => [v, v]),
        1,
      );
    gg.setAttribute("aShow", twice(show));
    gg.setAttribute("aShared", twice(shared));
    gg.setIndex(idx);
    return gg;
  };
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  const bodyM = new THREE.MeshLambertMaterial({ color: C.vehicle });
  const cabM = new THREE.MeshLambertMaterial({ color: C.cab });
  const lightM = new THREE.MeshBasicMaterial({ color: C.brass });
  const hullM = new THREE.MeshLambertMaterial({ color: C.hull });
  const part = (
    m: THREE.Material,
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const o = new THREE.Mesh(boxG, m);
    o.scale.set(sx, sy, sz);
    o.position.set(x, y, z);
    return o;
  };
  const mkTruck = (van: boolean) => {
    const t = new THREE.Group();
    const L = van ? 0.022 : 0.032;
    t.add(
      part(bodyM, L, 0.014, 0.014, -0.004, 0, 0.009),
      part(cabM, 0.012, 0.013, 0.012, L / 2 + 0.002, 0, 0.007),
      part(lightM, 0.003, 0.01, 0.002, L / 2 + 0.002, 0, 0.0135),
    );
    return t;
  };
  const mkBoat = () => {
    const b = new THREE.Group();
    b.add(
      part(hullM, 0.03, 0.012, 0.005, 0, 0, 0.003),
      part(bodyM, 0.01, 0.008, 0.007, -0.004, 0, 0.008),
      part(lightM, 0.003, 0.003, 0.003, -0.004, 0, 0.013),
    );
    return b;
  };
  const vehG = new THREE.Group();
  scene.add(vehG);
  const ribbons: { P: Path; w: number; mat: THREE.ShaderMaterial }[] = [];
  const veh: Vehicle[] = [];
  const addV = (
    p2: Pt[],
    kind: "truck" | "van" | "boat",
    lead = false,
    stopFrac = 1,
  ) => {
    const P = dens(p2);
    const mat = routeMat(C.route);
    ribbons.push({ P, w: lead ? 0.013 : 0.007, mat });
    const mesh = kind === "boat" ? mkBoat() : mkTruck(kind === "van");
    vehG.add(mesh);
    const v: Vehicle = {
      P,
      mesh,
      mat,
      lead,
      d: lead ? 0 : rnd() * P.len * 0.7,
      speed: (kind === "boat" ? 0.000035 : 0.00006) * (0.75 + rnd() * 0.5),
      stop: P.len * stopFrac,
      wait: 0,
    };
    veh.push(v);
    return v;
  };
  const R0 = roadO[0],
    R1 = roadO[1];
  const nearRiver = (x: number, y: number) => Math.abs(y - river(x)) < 0.06;
  const crossing = (bx: number) => {
    let best = { d: Infinity, y: 0, wx: 0, wy: 0 };
    for (let y = -E; y <= E; y += 0.004) {
      const [wx, wy] = rot(bx, y);
      const d = Math.abs(wy - river(wx));
      if (d < best.d) best = { d, y, wx, wy };
    }
    return best;
  };
  // Two bridges; road vehicles may only cross the river on these
  const BRX = [-4, 5].map((i) => roadO[i]);
  const deckM = new THREE.MeshLambertMaterial({
    color: C.deck,
    transparent: true,
  });
  const railM = new THREE.MeshBasicMaterial({
    color: C.mute,
    transparent: true,
  });
  const pierM = new THREE.MeshLambertMaterial({
    color: C.brass,
    transparent: true,
  });
  BRX.forEach((bx) => {
    const c = crossing(bx);
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(0.034, 0.17, 0.004),
      deckM,
    );
    deck.position.set(c.wx, c.wy, 0.004);
    deck.rotation.z = ang;
    scene.add(deck);
    [-1, 1].forEach((sd) => {
      const off = rot(sd * 0.017, 0);
      const r = new THREE.Mesh(
        new THREE.BoxGeometry(0.002, 0.17, 0.007),
        railM,
      );
      r.position.set(c.wx + off[0], c.wy + off[1], 0.008);
      r.rotation.z = ang;
      scene.add(r);
    });
  });
  const onBridge = (x: number, y: number) => {
    const xr = toR(x, y)[0];
    return BRX.some((b) => Math.abs(xr - b) < 0.02);
  };
  const valid = (p2w: Pt[]) =>
    dens(p2w).pts.every(([x, y]) => !nearRiver(x, y) || onBridge(x, y));
  const lead = addV(
    W([
      [-1.0, R0],
      [cx0, R0],
    ]),
    "truck",
    true,
  );
  const cands: Pt[][] = [];
  for (let i = -10; i <= 10; i++) {
    if (i === 0 || i === 1) continue;
    const o = roadO[i];
    [-1, 1].forEach((s) => {
      const side = s > 0 ? R1 : R0;
      cands.push(
        W([
          [s * 1.75, o],
          [side, o],
          [side, cx0],
        ]),
      );
      cands.push(
        W([
          [o, s * 1.75],
          [o, side],
          [cx0, side],
        ]),
      );
    });
  }
  const viaBridge = BRX.map((b) =>
    W([
      [b, -1.75],
      [b, R0],
      [cx0, R0],
    ]),
  ).filter(valid);
  const pool = cands.filter(valid).sort(() => rnd() - 0.5);
  [...viaBridge, ...pool]
    .slice(0, mob ? 7 : 12)
    .forEach((p2, k) => addV(p2, k % 3 ? "truck" : "van"));
  // Boats land at a pier on road 0, then the route follows that road to the relief centre
  const land = crossing(R0);
  const pier = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.006), pierM);
  pier.position.set(land.wx, land.wy, 0.005);
  pier.rotation.z = ang;
  scene.add(pier);
  [-1.8, 1.8, -1.3, 1.4].slice(0, mob ? 2 : 4).forEach((x0) => {
    const p2: Pt[] = [];
    const st = x0 < land.wx ? 0.04 : -0.04;
    for (let x = x0; st > 0 ? x < land.wx : x > land.wx; x += st)
      p2.push([x, river(x)]);
    p2.push([land.wx, land.wy]);
    let jd = 0;
    for (let i = 1; i < p2.length; i++)
      jd += Math.hypot(p2[i][0] - p2[i - 1][0], p2[i][1] - p2[i - 1][1]);
    W([
      [R0, land.y + 0.04],
      [R0, cx0],
    ]).forEach((pt) => p2.push(pt));
    addV(p2, "boat", false, jd / dens(p2).len);
  });

  // Many routes end on the same roads. Each stretch of road is drawn once, by the first route on it (the lead
  // truck's first), so lines never stack; that stretch stays drawn while the others still drive it.
  {
    const CELL = 0.01,
      NEAR = 0.0045;
    type Claim = {
      x: number;
      y: number;
      dx: number;
      dy: number;
      owner: number;
      i: number;
    };
    const grid = new Map<string, Claim[]>();
    const key = (x: number, y: number) =>
      `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
    const masks = ribbons.map((r) => ({
      show: new Float32Array(r.P.pts.length).fill(1),
      shared: new Float32Array(r.P.pts.length),
    }));
    ribbons.forEach((r, ri) => {
      const pts = r.P.pts;
      const dir = (i: number) => {
        const a = pts[Math.max(0, i - 1)],
          b = pts[Math.min(pts.length - 1, i + 1)];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      };
      pts.forEach(([x, y], i) => {
        const [dx, dy] = dir(i);
        const cx = Math.floor(x / CELL),
          cy = Math.floor(y / CELL);
        for (let gx = cx - 1; gx <= cx + 1; gx++)
          for (let gy = cy - 1; gy <= cy + 1; gy++)
            for (const c of grid.get(`${gx},${gy}`) ?? []) {
              // Only a parallel route counts as the same road; a crossing one keeps its line.
              if (
                Math.hypot(c.x - x, c.y - y) < NEAR &&
                Math.abs(dx * c.dy - dy * c.dx) < 0.35
              ) {
                masks[ri].show[i] = 0;
                masks[c.owner].shared[c.i] = 1;
              }
            }
      });
      pts.forEach(([x, y], i) => {
        if (!masks[ri].show[i]) return;
        const [dx, dy] = dir(i);
        const k = key(x, y);
        const list = grid.get(k) ?? [];
        list.push({ x, y, dx, dy, owner: ri, i });
        grid.set(k, list);
      });
    });
    ribbons.forEach((r, ri) =>
      vehG.add(
        new THREE.Mesh(
          pathRibbon(r.P, r.w, masks[ri].show, masks[ri].shared),
          r.mat,
        ),
      ),
    );
  }

  // Country level: requests, depots, routes
  const NEEDS: { n: string; ll: LonLat }[] = [
    { n: "Kuala Krai", ll: O },
    { n: "Dungun", ll: [103.42, 4.76] },
    { n: "Temerloh", ll: [102.42, 3.45] },
    { n: "Pekan", ll: [103.39, 3.49] },
    { n: "Segamat", ll: [102.82, 2.51] },
    { n: "Kota Tinggi", ll: [103.9, 1.73] },
    { n: "Sibu", ll: [111.82, 2.29] },
    { n: "Beaufort", ll: [115.75, 5.35] },
  ];
  const DEP: LonLat[] = [
    [101.69, 3.14],
    [101.08, 4.6],
    [103.33, 3.82],
    [103.76, 1.49],
    [103.14, 5.33],
    [110.34, 1.55],
    [116.07, 5.98],
  ];
  const RT = [
    [2, 0],
    [4, 0],
    [1, 0],
    [4, 1],
    [2, 1],
    [0, 2],
    [2, 3],
    [0, 3],
    [3, 4],
    [0, 4],
    [3, 5],
    [5, 6],
    [6, 7],
  ];
  const ringMat = new THREE.MeshBasicMaterial({
    color: C.brass,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ringG = new THREE.RingGeometry(0.7, 1, 40);
  const needM = NEEDS.map((n) => {
    const m = new THREE.Mesh(ringG, ringMat);
    m.position.copy(V(n.ll[0], n.ll[1], 0.01));
    scene.add(m);
    return m;
  });
  const depMat = new THREE.MeshBasicMaterial({
    color: C.ink,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const depG = new THREE.PlaneGeometry(1.3, 1.3);
  const depM = DEP.map((d) => {
    const m = new THREE.Mesh(depG, depMat);
    m.position.copy(V(d[0], d[1], 0.01));
    scene.add(m);
    return m;
  });
  const cRouteMat = new THREE.LineBasicMaterial({
    color: C.route,
    transparent: true,
    opacity: 0.85,
  });
  const routes = RT.map(([a, b]) => {
    const A = V(DEP[a][0], DEP[a][1]),
      B = V(NEEDS[b].ll[0], NEEDS[b].ll[1]);
    const M = A.clone().lerp(B, 0.5);
    M.z = A.distanceTo(B) * 0.32;
    const c = new THREE.QuadraticBezierCurve3(A, M, B);
    const l = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(c.getPoints(64)),
      cRouteMat,
    );
    l.geometry.setDrawRange(0, 0);
    scene.add(l);
    return { c, l };
  });
  const pPos = new Float32Array(routes.length * 9);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: C.route,
    size: 4 * DPR,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  scene.add(new THREE.Points(pGeo, pMat));

  // Labels appear and fade by camera height
  const L = createLabels(role(stage, "labels"));
  const truckL = L.add(
    "600 L water<small>from Kuantan · synthetic</small>",
    new THREE.Vector3(),
    "truck",
  );
  truckL.manual = true;
  L.add(
    "PPS SK Manik Urai<small>relief centre</small>",
    new THREE.Vector3(SC[0], SC[1], 0.09),
    "",
    [0, 3.2],
  );
  L.add("Kuala Krai", V(O[0], O[1]), "need", [3.2, 55]);
  L.add("Kelantan", V(102.1, 5.75), "big", [45, 260]);
  NEEDS.slice(1).forEach((n) =>
    L.add(n.n, V(n.ll[0], n.ll[1]), "need", [300, 1e9]),
  );
  const malaysia = L.add("Malaysia", V(108.4, 0.9), "big", [1400, 1e9]);
  const band = (h: number, [a, b]: [number, number]) =>
    ss(a * 0.7, a + 0.001, h) * (1 - ss(b, b * 1.5, h));
  let hEnd = 2600;
  const cEnd = V(109.4, 3.8);
  function resize() {
    R!.setSize(window.innerWidth, window.innerHeight);
    cam.aspect = window.innerWidth / window.innerHeight;
    cam.updateProjectionMatrix();
    const vf = (38 * Math.PI) / 180;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
    hEnd = Math.max(1050 / Math.tan(hf / 2), 380 / Math.tan(vf / 2)) * 1.06;
    malaysia.band = [hEnd * 0.55, 1e9];
  }
  resize();

  const scaleEl = role(stage, "scale");
  let lastScale = "";
  const tick = frameClock();
  const cp = new THREE.Vector3(),
    lk = new THREE.Vector3(),
    op = new THREE.Vector3(),
    ol = new THREE.Vector3();

  function render(p: number, t: number) {
    const dt = tick(t);
    lead.d = lerp(lead.P.len * 0.08, lead.stop, ss(0, 0.3, p));
    for (const v of veh) {
      if (!v.lead) {
        if (v.wait > 0) {
          v.wait -= dt;
          if (v.wait <= 0) v.d = 0;
        } else {
          v.d += v.speed * dt;
          if (v.d >= v.stop) {
            v.d = v.stop;
            v.wait = 1600 + rnd() * 1600;
          }
        }
      }
      const a = at(v.P, v.d);
      v.mesh.position.set(a.x, a.y, 0);
      v.mesh.rotation.z = a.h;
      v.mesh.visible = v.lead || v.wait <= 0;
      v.mat.uniforms.uHead.value = v.d;
      v.mat.uniforms.uTime.value = t;
    }
    const la = at(lead.P, lead.d);
    const D = [Math.cos(la.h), Math.sin(la.h)];

    // Camera: chase the lead truck, then pull back into the overhead zoom
    const b = ss(0.05, 0.3, p);
    const zz = ss(0.08, 1, p);
    const h = Math.exp(lerp(Math.log(0.32), Math.log(hEnd), zz));
    const tilt = lerp(1.05, 0.36, ss(0.08, 0.6, p));
    const az = lerp(-0.35, 0, ss(0.1, 0.85, p));
    const w = ss(Math.log(260), Math.log(hEnd), Math.log(h));
    const cx = lerp(SC[0] * 0.6, cEnd.x, w),
      cy = lerp(SC[1] * 0.6, cEnd.y, w);
    const back = h * Math.tan(tilt);
    op.set(cx - Math.sin(az) * back, cy - Math.cos(az) * back, h);
    ol.set(cx, cy, 0);
    const lat = isMobile() ? 0.012 : 0.05;
    cp.set(
      la.x - D[0] * 0.17 + D[1] * lat,
      la.y - D[1] * 0.17 - D[0] * lat,
      0.07,
    );
    lk.set(la.x + D[0] * 0.3, la.y + D[1] * 0.3, 0.005);
    cam.position.copy(cp).lerp(op, b);
    cam.lookAt(lk.clone().lerp(ol, b));
    const hz = Math.max(cam.position.z, 0.02);
    cam.near = hz * 0.02;
    cam.far = Math.max(hz * 60, 6);
    cam.updateProjectionMatrix();
    const H = cam.position.z;

    const sv = 1 - ss(2.4, 9, H);
    roadMat.opacity = 0.5 * sv;
    asphalt.opacity = sv;
    riverMat.opacity = 0.85 * sv + 0.3 * (1 - sv) * (1 - ss(60, 200, H));
    floodMat.opacity = 0.12 * sv;
    bMat.opacity = sv;
    bMesh.visible = sv > 0.01;
    sMat.opacity = sv;
    brassLine.opacity = sv;
    deckM.opacity = sv;
    railM.opacity = sv;
    pierM.opacity = sv;
    beamMat.opacity = (isDark() ? 0.22 : 0.35) * (1 - ss(4, 20, H));
    const ph = (t / 1700) % 1;
    pulse.scale.setScalar(0.04 + ph * 0.25);
    pulseMat.opacity = (1 - ph) * 0.9 * sv;
    ppsGlow.material.opacity = sv;
    vehG.visible = H < 7;
    const rv = 1 - ss(2.5, 7, H);
    for (const v of veh) v.mat.uniforms.uOp.value = rv;
    microMat.opacity = 0.5 * ss(1.6, 5, H) * (1 - ss(22, 45, H));
    fineMat.opacity = 0.55 * ss(14, 40, H) * (1 - ss(260, 700, H));
    countryMat.opacity = 0.6 * ss(140, 420, H);
    const cvis = ss(120, 320, H);
    const ms =
      ((isMobile() ? 6 : 8) * 2 * H * Math.tan((19 * Math.PI) / 180)) /
      window.innerHeight;
    needM.forEach((m) => m.scale.setScalar(ms));
    depM.forEach((m) => m.scale.setScalar(ms));
    ringMat.opacity = cvis;
    depMat.opacity = cvis * 0.85;
    const rp = ss(0.62, 0.92, p);
    routes.forEach((r, i) =>
      r.l.geometry.setDrawRange(0, Math.floor(65 * clamp(rp * 1.6 - i * 0.05))),
    );
    pMat.opacity = ss(0.7, 0.85, p);
    routes.forEach((r, i) => {
      for (let k = 0; k < 3; k++) {
        const v = r.c.getPoint((t / 2600 + k / 3 + i * 0.13) % 1);
        pPos.set([v.x, v.y, v.z], (i * 3 + k) * 3);
      }
    });
    pGeo.attributes.position.needsUpdate = true;
    truckL.pos.set(la.x, la.y, 0.03);
    truckL.o = 1 - ss(0.18, 0.28, p);
    L.update(cam, (it: Label) =>
      it.manual ? it.o : it.band ? band(H, it.band) : 0,
    );
    const N = Math.max(
      100,
      Math.round((2 * H * Math.tan((19 * Math.PI) / 180) * 1100) / 0.2),
    );
    const pw = Math.pow(10, Math.floor(Math.log10(N)) - 1);
    const s = "1 : " + (Math.round(N / pw) * pw).toLocaleString("en-MY");
    if (s !== lastScale) {
      scaleEl.textContent = s;
      lastScale = s;
    }
    toggleLater(stage, p);
    R!.render(scene, cam);
  }

  return {
    render,
    resize,
    origin: () => project(cam, V(O[0], O[1])),
    dispose: () => {
      L.dispose();
      disposeObject(scene);
      disposeRenderer(R);
    },
  };
}
