import * as THREE from "three";
import { PEN, samplePoly } from "../lib/geo";
import {
  clamp,
  frameClock,
  isMobile,
  lerp,
  mulberry,
  pixelRatio,
  ss,
} from "../lib/math";
import { pointer } from "../lib/pointer";
import { C, glowBlending, isDark } from "../theme";
import {
  createLabels,
  createRenderer,
  disposeObject,
  disposeRenderer,
  glow,
  points,
  project,
  role,
  toggleLater,
  type Label,
} from "../three/helpers";
import type { Scene, SceneContext } from "./types";

type Node = {
  n: string;
  d: string;
  p: THREE.Vector3;
  core: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  halo: THREE.Sprite;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  lab: Label;
};
type Status = "draft" | "await" | "approved";

// "Many agents. One decision.": a simulated event drops a request into the copilot, and it passes through
// Clarix's real agents (clarix-agents: triage, review flags, allocation, briefing) to a suggestion the event lead
// approves. The roles are the real ones; the event and its figures are simulated.
export function createAgentsScene(
  stage: HTMLElement,
  ctx: SceneContext,
): Scene | null {
  const R = createRenderer(role(stage, "gl"));
  if (!R) return null;
  const mob = isMobile();
  const DPR = pixelRatio();
  const F = ctx.fonts;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.ground);
  scene.fog = new THREE.Fog(C.ground, 8, 34);
  const cam = new THREE.PerspectiveCamera(
    mob ? 55 : 40,
    window.innerWidth / window.innerHeight,
    0.1,
    120,
  );
  scene.add(cam);
  const rnd = mulberry(5);
  const dust: number[] = [];
  for (let i = 0; i < (mob ? 380 : 800); i++)
    dust.push(-6 + rnd() * 26, -6 + rnd() * 12, 4 - rnd() * 24);
  scene.add(
    new THREE.Points(
      points(dust),
      new THREE.PointsMaterial({
        color: C.mute,
        size: 1.3 * DPR,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.35,
      }),
    ),
  );

  const L = createLabels(role(stage, "labels"));
  const nodeSpec = [
    ["Copilot", "New request: 1,200 L water", [0, 0, 0]],
    ["Triage agent", "Urgency 86 · 770 L open", [3.4, 1.1, -2.8]],
    ["Flag agent", "No duplicate found", [6.9, -0.7, -5.6]],
    ["Allocation agent", "Suggests 600 L from Kuantan", [10.1, 0.9, -8.7]],
    ["Briefing agent", "1 suggestion for the lead", [13.4, -0.1, -11.8]],
  ] as const;
  // Each agent wears one of the hero ring's pastels (C.agentGlows / agentCores), warm to cool along the chain:
  // wheat, apricot, dusty rose, sea glass, moss (moss rather than sage, which looked like sea glass beside it).
  const HUE = [4, 5, 6, 0, 3];
  const coreOf = (i: number) => new THREE.Color(C.agentCores[HUE[i]]);
  const glowOf = (i: number) => new THREE.Color(C.agentGlows[HUE[i]]);
  const NODES: Node[] = nodeSpec.map(([n, d, xyz], i) => {
    const p = new THREE.Vector3(...xyz);
    const g = new THREE.Group();
    g.position.copy(p);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 20, 20),
      new THREE.MeshBasicMaterial({ color: coreOf(i), transparent: true }),
    );
    const halo = glow(C.agentGlows[HUE[i]], 1.0);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.32, 48),
      new THREE.MeshBasicMaterial({
        color: coreOf(i),
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    g.add(core, halo, ring);
    scene.add(g);
    return {
      n,
      d,
      p,
      core,
      halo,
      ring,
      lab: L.add(`${n}<small>${d}</small>`, p, "node"),
    };
  });
  // Ambient network
  const amb: THREE.Vector3[] = [];
  for (let i = 0; i < (mob ? 24 : 44); i++) {
    const base = NODES[0].p.clone().lerp(NODES[4].p, rnd());
    amb.push(
      base.add(
        new THREE.Vector3(
          (rnd() - 0.5) * 9,
          (rnd() - 0.5) * 6,
          (rnd() - 0.5) * 9,
        ),
      ),
    );
  }
  const ambMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.035, 8, 8),
    new THREE.MeshBasicMaterial({
      color: isDark() ? C.mute : C.pulseRecord,
      transparent: true,
      opacity: isDark() ? 0.6 : 0.75,
    }),
    amb.length,
  );
  amb.forEach((a, i) =>
    ambMesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(a.x, a.y, a.z)),
  );
  scene.add(ambMesh);
  const ae: number[] = [];
  amb.forEach((a, i) => {
    const j = (i * 7 + 3) % amb.length;
    ae.push(a.x, a.y, a.z, amb[j].x, amb[j].y, amb[j].z);
  });
  scene.add(
    new THREE.LineSegments(
      points(ae),
      new THREE.LineBasicMaterial({
        color: C.mute,
        transparent: true,
        opacity: 0.07,
      }),
    ),
  );
  // Hand-off vectors
  const segs = [0, 1, 2, 3].map((k) => {
    const A = NODES[k].p,
      B = NODES[k + 1].p;
    const M = A.clone()
      .lerp(B, 0.5)
      .add(new THREE.Vector3(0, 1.1 * (k % 2 ? -1 : 1), 0.6));
    const c = new THREE.QuadraticBezierCurve3(A, M, B);
    // Each hand-off shades from the sending agent's colour to the receiving one's.
    const geo = new THREE.BufferGeometry().setFromPoints(c.getPoints(90));
    const from = coreOf(k);
    const to = coreOf(k + 1);
    const col = new Float32Array(91 * 3);
    for (let j = 0; j <= 90; j++) {
      const x = from.clone().lerp(to, j / 90);
      col.set([x.r, x.g, x.b], j * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const l = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
      }),
    );
    l.geometry.setDrawRange(0, 0);
    scene.add(l);
    return { c, l };
  });
  const tipG = glow(C.agentGlows[HUE[1]], 0.9);
  scene.add(tipG);
  const FP = mob ? 6 : 10;
  const fPos = new Float32Array(4 * FP * 3);
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute("position", new THREE.BufferAttribute(fPos, 3));
  const fCol = new Float32Array(4 * FP * 3);
  fGeo.setAttribute("color", new THREE.BufferAttribute(fCol, 3));
  const flowTint = new THREE.Color();
  scene.add(
    new THREE.Points(
      fGeo,
      new THREE.PointsMaterial({
        vertexColors: true,
        size: (isDark() ? 3 : 4) * DPR,
        sizeAttenuation: false,
        transparent: true,
        blending: glowBlending(),
        depthWrite: false,
      }),
    ),
  );

  // The event: rain over a radar of Kelantan, then a request drops into the intake agent
  const N0 = NODES[0].p;
  const evL = N0.clone().add(new THREE.Vector3(0, 2.2, 0));
  const evP = N0.clone().add(new THREE.Vector3(0, 4.6, 6.4));
  const RN = mob ? 300 : 700;
  const rPos = new Float32Array(RN * 6);
  const rain = [...Array(RN)].map(() => ({
    x: N0.x + (rnd() - 0.5) * 16,
    y: rnd() * 10 - 1.2,
    z: N0.z + (rnd() - 0.5) * 10,
    l: 0.25 + rnd() * 0.35,
    v: 0.004 + rnd() * 0.004,
  }));
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
  const rMat = new THREE.LineBasicMaterial({
    color: C.sage,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rGeo, rMat);
  rainLines.frustumCulled = false;
  scene.add(rainLines);
  const radar = new THREE.Group();
  radar.position.copy(N0).add(new THREE.Vector3(0, -0.9, 0));
  scene.add(radar);
  const kd: number[] = [];
  samplePoly(
    PEN,
    mob ? 0.03 : 0.02,
    (lo, la) => kd.push((lo - 102.08) * 2.6, 0, -(la - 5.4) * 2.6),
    [100.9, 103.3, 4.3, 6.5],
  );
  const kMat = new THREE.PointsMaterial({
    color: C.mute,
    size: 1.6 * DPR,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  radar.add(new THREE.Points(points(kd), kMat));
  const rRingMat = new THREE.MeshBasicMaterial({
    color: C.sage,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  [1.5, 3, 4.5].forEach((r) => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.01, r + 0.01, 96),
      rRingMat,
    );
    m.rotation.x = -Math.PI / 2;
    radar.add(m);
  });
  const sweepMat = new THREE.MeshBasicMaterial({
    color: C.sage,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    blending: glowBlending(),
    depthWrite: false,
  });
  const sweep = new THREE.Mesh(
    new THREE.CircleGeometry(4.5, 48, 0, 0.6),
    sweepMat,
  );
  sweep.rotation.x = -Math.PI / 2;
  radar.add(sweep);
  const packet = glow(C.glowBrass, 0.8);
  scene.add(packet);
  const evEl = role(stage, "event");
  const reqEl = role(stage, "req");
  let entered = false;
  const tick = frameClock();

  // The suggestion card, held in front of the camera
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 600;
  const g = cv.getContext("2d")!;
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4;
  const cardMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthTest: false,
  });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.11), cardMat);
  card.renderOrder = 10;
  cam.add(card);
  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };
  let key = "";
  function draw(lines: number, status: Status, pressed: boolean) {
    const k = `${lines}${status}${pressed}`;
    if (k === key) return;
    key = k;
    g.clearRect(0, 0, 1024, 600);
    rr(3, 3, 1018, 594, 16);
    g.fillStyle = C.panel;
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle =
      status === "await" ? C.brass : status === "approved" ? C.sage : C.line;
    g.stroke();
    g.font = `600 24px ${F.mono}`;
    g.fillStyle = C.mute;
    g.fillText("S-0147 · SUGGESTION", 52, 70);
    const chip = {
      draft: "DRAFTING",
      await: "AWAITING LEAD",
      approved: "APPROVED",
    }[status];
    g.textAlign = "right";
    g.fillStyle =
      status === "await" ? C.brass : status === "approved" ? C.sage : C.mute;
    g.fillText(chip, 972, 70);
    g.textAlign = "left";
    g.font = `800 66px ${F.display}`;
    g.fillStyle = C.ink;
    g.fillText("600 L WATER → KUALA KRAI", 52, 158);
    (
      [
        ["URGENCY", "86 · 770 L still open"],
        ["STOCK", "900 L at Kuantan"],
        ["DISTANCE", "Nearest site, 210 km"],
      ] as const
    ).forEach(([a, b], i) => {
      const y = 232 + i * 64;
      if (i < lines) {
        g.font = `600 24px ${F.mono}`;
        g.fillStyle = C.sage;
        g.fillText(a, 52, y);
        g.font = `500 32px ${F.sans}`;
        g.fillStyle = C.ink;
        g.fillText(b, 190, y);
      } else {
        g.fillStyle = C.line;
        g.fillRect(52, y - 22, 420 - i * 60, 20);
      }
    });
    rr(52, 460, 230, 86, 6);
    g.fillStyle =
      status === "draft" ? C.line : pressed ? C.brassPressed : C.brass;
    g.fill();
    g.font = `800 40px ${F.display}`;
    g.fillStyle = C.ground;
    g.textAlign = "center";
    g.fillText("APPROVE", 167, 516);
    rr(304, 460, 200, 86, 6);
    g.lineWidth = 3;
    g.strokeStyle = C.mute;
    g.stroke();
    g.fillStyle = C.mute;
    g.fillText("REJECT", 404, 516);
    g.textAlign = "left";
    if (status === "approved") {
      g.save();
      g.translate(770, 470);
      g.rotate(-0.16);
      g.lineWidth = 7;
      g.strokeStyle = C.sage;
      g.strokeRect(-170, -56, 340, 104);
      g.font = `800 70px ${F.stencil}`;
      g.fillStyle = C.sage;
      g.textAlign = "center";
      g.fillText("APPROVED", 0, 22);
      g.restore();
    }
    tex.needsUpdate = true;
  }
  draw(0, "draft", false);
  let disposed = false;
  document.fonts?.ready.then(() => {
    if (!disposed) key = "";
  });
  const cursor = role(stage, "cursor");

  function resize() {
    R!.setSize(window.innerWidth, window.innerHeight);
    cam.aspect = window.innerWidth / window.innerHeight;
    cam.updateProjectionMatrix();
  }
  const S0 = [0.2, 0.33, 0.46, 0.58];
  const SL = 0.075;
  const camT = new THREE.Vector3(),
    camP = new THREE.Vector3();
  const centroid = NODES[0].p.clone().lerp(NODES[4].p, 0.5);
  let first = true;
  const hidden = new THREE.Vector3(0, -99, 0);

  function render(p: number, t: number) {
    const dt = tick(t);
    if (!entered) {
      entered = true;
      ctx.onAgentsEnter?.();
    }
    const ev = 1 - ss(0.1, 0.16, p);
    const drop = ss(0.08, 0.16, p);
    const camE = ss(0.1, 0.2, p);
    const storm = 1 - ss(0.14, 0.26, p);
    evEl.style.opacity = ev.toFixed(3);
    evEl.style.transform = `translate(-50%,calc(-50% - ${((1 - ev) * 40).toFixed(1)}px))`;
    reqEl.style.opacity = (ss(0.03, 0.07, p) * (1 - ss(0.08, 0.1, p))).toFixed(
      3,
    );
    rain.forEach((r, i) => {
      r.y -= r.v * dt;
      if (r.y < -1.2) r.y += 10;
      rPos.set([r.x, r.y, r.z, r.x + 0.04, r.y + r.l, r.z], i * 6);
    });
    rGeo.attributes.position.needsUpdate = true;
    rMat.opacity = 0.35 * storm;
    kMat.opacity = 0.5 * storm;
    rRingMat.opacity = 0.3 * storm;
    sweepMat.opacity = 0.18 * storm;
    radar.visible = storm > 0;
    rainLines.visible = storm > 0;
    sweep.rotation.z = -t * 0.0012;
    packet.visible = p > 0.08 && p < 0.165;
    if (packet.visible) {
      const u = drop,
        w = 1 - u;
      const m = evL
        .clone()
        .lerp(N0, 0.5)
        .add(new THREE.Vector3(0.7, 0, 0));
      packet.position.set(
        w * w * evL.x + 2 * w * u * m.x + u * u * N0.x,
        w * w * evL.y + 2 * w * u * m.y + u * u * N0.y,
        w * w * evL.z + 2 * w * u * m.z + u * u * N0.z,
      );
      packet.scale.setScalar(0.6 + 0.25 * Math.sin(t * 0.012));
    }

    const grow = S0.map((s) => ss(s, s + SL, p));
    const lit = [
      ss(0.15, 0.17, p),
      ...S0.map((s) => ss(s + SL * 0.85, s + SL, p)),
    ];
    let tip = NODES[0].p.clone();
    let cur = -1;
    segs.forEach((s, k) => {
      s.l.geometry.setDrawRange(0, Math.floor(91 * grow[k]));
      if (grow[k] > 0) {
        cur = k;
        tip = grow[k] < 1 ? s.c.getPoint(grow[k]) : NODES[k + 1].p.clone();
      }
    });
    tipG.position.copy(tip);
    if (cur >= 0) tipG.material.color.copy(glowOf(cur + 1));
    tipG.visible = cur >= 0 && grow[cur] < 1;
    tipG.scale.setScalar(0.7 + 0.25 * Math.sin(t * 0.01));
    const show = ss(0.68, 0.76, p);
    const pull = ss(0.66, 0.74, p);
    NODES.forEach((N, i) => {
      const l = lit[i];
      N.core.material.opacity = 0.35 + 0.65 * l;
      N.halo.material.opacity = (0.15 + 0.85 * l) * (1 - 0.55 * show);
      N.halo.scale.setScalar(0.8 + 0.4 * l + 0.06 * Math.sin(t * 0.004 + i));
      N.ring.material.opacity = l * (1 - show);
      N.ring.lookAt(cam.position);
      N.ring.scale.setScalar(1 + 0.15 * Math.sin(t * 0.003 + i));
      N.lab.o = l * (1 - 0.75 * show);
    });
    let fi = 0;
    segs.forEach((s, k) => {
      for (let j = 0; j < FP; j++) {
        const at = (t * 0.00035 + j / FP) % 1;
        const v = grow[k] >= 1 ? s.c.getPoint(at) : hidden;
        flowTint.copy(glowOf(k)).lerp(glowOf(k + 1), at);
        fCol.set([flowTint.r, flowTint.g, flowTint.b], fi * 3);
        fPos.set([v.x, v.y, v.z], fi++ * 3);
      }
    });
    fGeo.attributes.position.needsUpdate = true;
    fGeo.attributes.color.needsUpdate = true;

    // Camera: event view, then follow the tip, then pull back to the whole path
    const close = new THREE.Vector3(-1.5, 1.0, mob ? 5 : 4);
    const wide = new THREE.Vector3(8.5, 4.2, 10.5);
    camT.copy(tip).lerp(centroid, pull);
    camP
      .copy(camT)
      .add(close.clone().lerp(wide, pull))
      .add(new THREE.Vector3(pointer.nx * 0.3, pointer.ny * 0.2, 0));
    camP.lerp(evP, 1 - camE);
    camT.lerp(evL, 1 - camE);
    if (first) {
      cam.position.copy(camP);
      first = false;
    } else cam.position.lerp(camP, 0.1);
    cam.lookAt(camT);

    // The suggestion and a person's approval
    const lines = Math.floor(clamp((p - 0.72) / 0.05) * 3.99);
    const status: Status = p < 0.78 ? "draft" : p < 0.87 ? "await" : "approved";
    const pressed = p > 0.84 && p < 0.87;
    draw(lines, status, pressed);
    const fall = ss(0.9, 1, p);
    cardMat.opacity = show;
    card.position.set(0, -0.15 - fall * fall * 4.5, -5.2);
    card.rotation.set(
      -fall * 1.1 - pointer.ny * 0.06 * (1 - fall),
      pointer.nx * 0.1 * (1 - fall),
      fall * 0.2,
    );
    cam.updateMatrixWorld();
    L.update(cam, (it) => it.o);
    const cOn = p > 0.78 && p < 0.92;
    cursor.style.opacity = cOn ? "1" : "0";
    if (cOn) {
      card.updateMatrixWorld();
      const [bx, by] = project(
        cam,
        card.localToWorld(new THREE.Vector3(-1.2, -0.74, 0)),
      );
      const m = ss(0.79, 0.845, p);
      cursor.style.transform = `translate(${lerp(window.innerWidth * 0.88, bx, m)}px,${lerp(window.innerHeight * 0.96, by, m)}px) scale(${pressed ? 0.82 : 1})`;
    }
    toggleLater(stage, p);
    R!.render(scene, cam);
  }

  return {
    render,
    resize,
    origin: () => {
      card.updateMatrixWorld();
      const v = new THREE.Vector3();
      card.getWorldPosition(v);
      return project(cam, v);
    },
    dispose: () => {
      disposed = true;
      L.dispose();
      disposeObject(scene);
      disposeRenderer(R);
    },
  };
}
