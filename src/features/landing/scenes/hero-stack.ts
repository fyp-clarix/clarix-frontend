import * as THREE from "three";
import { BOR, PEN, samplePoly } from "../lib/geo";
import { clamp, ease, frameClock, isMobile, pixelRatio, ss } from "../lib/math";
import { pointer } from "../lib/pointer";
import { C, glowBlending, isDark } from "../theme";
import { createLabels, createRenderer, disposeObject, disposeRenderer, glow, points, project, role } from "../three/helpers";
import type { Scene } from "./types";

// "The stack": needs on a dotted Malaysia, a ring of agents, and a ring of record blocks.
// A pulse climbs from a request through the agents and a brass approval point into a block.
export function createHeroScene(hero: HTMLElement): Scene | null {
  const R = createRenderer(role(hero, "gl"), true);
  if (!R) return null;
  const mob = isMobile();
  const DPR = pixelRatio();
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 100);
  cam.position.set(0, 2.6, 11);
  cam.lookAt(0, 0, 0);
  const stack = new THREE.Group();
  scene.add(stack);

  // NEEDS: dotted Malaysia with shader ripples (Borneo shifted west to tighten the layout)
  const needs = new THREE.Group();
  stack.add(needs);
  const K = 0.3;
  const PX = (lon: number, lat: number): [number, number] => {
    const l = lon > 108 ? lon - 3.2 : lon;
    return [(l - 108.1) * K, (4.0 - lat) * K];
  };
  const mp: number[] = [];
  [PEN, BOR].forEach((poly) =>
    samplePoly(poly, mob ? 0.13 : 0.09, (lo, la) => {
      const [x, z] = PX(lo, la);
      mp.push(x, 0, z);
    }),
  );
  const RIP = 6;
  const uR = [...Array(RIP)].map(() => new THREE.Vector4(0, 0, -99, 0));
  const mapMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uR: { value: uR },
      uSize: { value: 2.2 * DPR },
      uA: { value: new THREE.Color(C.mute) },
      uB: { value: new THREE.Color(C.glowBrass) },
      uOp: { value: 0 },
    },
    vertexShader: `uniform float uTime;uniform vec4 uR[${RIP}];uniform float uSize;varying float vI;
void main(){vec3 p=position;float I=0.;for(int i=0;i<${RIP};i++){vec4 r=uR[i];float age=uTime-r.z;
if(age>0.&&age<3.2){float d=distance(p.xz,r.xy);float w=exp(-pow((d-age*.55)*10.,2.));I+=w*(1.-age/3.2);}}
p.y+=I*.07;vI=I;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=uSize*(1.+I*1.6)*(11./-mv.z);}`,
    fragmentShader: `uniform vec3 uA;uniform vec3 uB;uniform float uOp;varying float vI;
void main(){vec2 c=gl_PointCoord-.5;if(dot(c,c)>.25)discard;gl_FragColor=vec4(mix(uA,uB,clamp(vI*1.4,0.,1.)),uOp*(.55+vI));}`,
  });
  needs.add(new THREE.Points(points(mp), mapMat));
  const NEEDS = ([[102.08, 5.4], [103.42, 4.76], [102.42, 3.45], [102.82, 2.51], [111.82, 2.29], [115.75, 5.35]] as const).map(([lo, la], i) => {
    const [x, z] = PX(lo, la);
    const g = new THREE.Group();
    g.position.set(x, 0.01, z);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.06, 0.085, 32),
      new THREE.MeshBasicMaterial({ color: C.brass, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    const gl = glow(C.glowBrass, isDark() ? 0.2 : 0.26);
    g.add(ring, gl);
    needs.add(g);
    return { g, ring, gl, x, z, next: i * 0.55 };
  });

  // AGENTS: a ring of nodes
  const agents = new THREE.Group();
  stack.add(agents);
  const NA = mob ? 6 : 7;
  const AR = 2.05;
  const nodes = [...Array(NA)].map((_, i) => {
    const a = (i / NA) * Math.PI * 2;
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * AR, 0, Math.sin(a) * AR);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 16), new THREE.MeshBasicMaterial({ color: C.agentCore })));
    const h = glow(C.glowSage, 0.55);
    g.add(h);
    agents.add(g);
    return { g, h, heat: 0 };
  });
  const ringPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(Math.cos(a) * AR, 0, Math.sin(a) * AR));
  }
  const ringMat = new THREE.LineBasicMaterial({ color: C.mute, transparent: true, opacity: 0.22 });
  agents.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), ringMat));
  const thr: number[] = [];
  nodes.forEach((n, i) => {
    const m = nodes[(i + 2) % NA];
    thr.push(n.g.position.x, 0, n.g.position.z, m.g.position.x, 0, m.g.position.z);
  });
  agents.add(new THREE.LineSegments(points(thr), new THREE.LineBasicMaterial({ color: C.mute, transparent: true, opacity: 0.1 })));
  const approval = new THREE.Group();
  approval.position.set(0, 0.75, 0);
  const apGlow = glow(C.glowBrass, isDark() ? 0.7 : 0.85);
  approval.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), new THREE.MeshBasicMaterial({ color: C.brass })), apGlow);
  stack.add(approval);

  // RECORD: a ring of blocks
  const record = new THREE.Group();
  stack.add(record);
  const NB = 12;
  const BR = 1.6;
  const boxG = new THREE.BoxGeometry(0.3, 0.2, 0.2);
  const edgeG = new THREE.EdgesGeometry(boxG);
  const blocks = [...Array(NB)].map((_, i) => {
    const a = (i / NB) * Math.PI * 2 + Math.PI / 2;
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * BR, 0, Math.sin(a) * BR);
    g.rotation.y = -a;
    const m = new THREE.Mesh(boxG, new THREE.MeshBasicMaterial({ color: C.panel2, transparent: true }));
    const e = new THREE.LineSegments(edgeG, new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.6 }));
    g.add(m, e);
    record.add(g);
    return { g, e, flash: 0 };
  });
  let recRot = 0;
  let recTarget = 0;
  let slot = 0;
  const spine = new THREE.Line(
    points([0, -1.7, 0, 0, 1.7, 0]),
    new THREE.LineDashedMaterial({ color: C.mute, dashSize: 0.06, gapSize: 0.08, transparent: true, opacity: 0.35 }),
  );
  spine.computeLineDistances();
  stack.add(spine);

  // The pulse and its trail
  const head = glow(C.glowInk, 0.5);
  stack.add(head);
  const TR = 14;
  const trPos = new Float32Array(TR * 3);
  const trGeo = new THREE.BufferGeometry();
  trGeo.setAttribute("position", new THREE.BufferAttribute(trPos, 3));
  const trMat = new THREE.PointsMaterial({ color: C.ink, size: 3 * DPR, sizeAttenuation: false, transparent: true, opacity: 0.7, blending: glowBlending(), depthWrite: false });
  stack.add(new THREE.Points(trGeo, trMat));
  const hist: THREE.Vector3[] = [];
  let cyc = { t0: -1e9, need: 0, hop: 0, sealed: false, rotateAt: 0 };
  const PER = 5600;

  const L = createLabels(role(hero, "labels"));
  const anchors = ([[-2.9, -1.7, 0, "Needs"], [-2.5, 0, 0, "Agents"], [-2.0, 1.7, 0, "Record"]] as const).map(([x, y, z, n]) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    stack.add(o);
    return { o, l: L.add(n, new THREE.Vector3(), "hl") };
  });
  const apL = L.add("Approval", new THREE.Vector3(), "hl-c");
  const LAY = { needs: -1.7, record: 1.7 };

  function resize() {
    R!.setSize(window.innerWidth, window.innerHeight);
    cam.aspect = window.innerWidth / window.innerHeight;
    cam.updateProjectionMatrix();
    const halfW = Math.tan((16 * Math.PI) / 180) * 11.3 * cam.aspect;
    stack.position.set(isMobile() ? 0 : halfW * 0.52, isMobile() ? 0.9 : -0.2, 0);
    stack.scale.setScalar(isMobile() ? 0.74 : Math.min(0.72, cam.aspect / 1.9));
  }
  resize();

  const T0 = performance.now();
  const tick = frameClock();
  const wp = new THREE.Vector3();
  const bez = (a: THREE.Vector3, b: THREE.Vector3, lift: number, u: number) => {
    const m = a.clone().lerp(b, 0.5);
    m.y += lift;
    const w = 1 - u;
    return new THREE.Vector3(
      w * w * a.x + 2 * w * u * m.x + u * u * b.x,
      w * w * a.y + 2 * w * u * m.y + u * u * b.y,
      w * w * a.z + 2 * w * u * m.z + u * u * b.z,
    );
  };
  const local = (o: THREE.Object3D) => {
    o.getWorldPosition(wp);
    return stack.worldToLocal(wp.clone());
  };

  function render(_p: number, t: number, still = false) {
    const dt = tick(t);
    const sec = t / 1000;
    const intro = still ? 1 : ease(clamp((t - T0) / 1900));
    needs.position.y = LAY.needs - (1 - intro) * 2.6;
    record.position.y = LAY.record + (1 - intro) * 2.6;
    agents.scale.setScalar(0.4 + 0.6 * intro);
    mapMat.uniforms.uOp.value = intro;
    ringMat.opacity = 0.22 * intro;
    stack.rotation.x = pointer.ny * 0.08;
    stack.rotation.y = pointer.nx * 0.22 + Math.sin(sec * 0.18) * 0.12;
    needs.rotation.y = -Math.sin(sec * 0.18) * 0.06;
    needs.rotation.x = 0.42;
    agents.rotation.y = sec * 0.08;
    if (cyc.rotateAt && t >= cyc.rotateAt) {
      cyc.rotateAt = 0;
      recTarget -= (Math.PI * 2) / NB;
      slot = (slot + 1) % NB;
    }
    recRot += (recTarget - recRot) * 0.08;
    record.rotation.y = recRot;
    stack.updateMatrixWorld(true);
    mapMat.uniforms.uTime.value = sec;
    NEEDS.forEach((n, i) => {
      if (sec > n.next) {
        uR[i].set(n.x, n.z, sec, 1);
        n.next = sec + 2.6 + Math.random() * 2.4;
      }
      const age = sec - uR[i].z;
      n.gl.scale.setScalar(0.16 + 0.18 * Math.max(0, 1 - age));
      n.ring.scale.setScalar(1 + 0.25 * Math.sin(sec * 2 + i));
    });

    // Pulse journey: request → agents → approval → record
    if (!still && t - cyc.t0 > PER) cyc = { t0: t, need: (Math.random() * NEEDS.length) | 0, hop: (Math.random() * NA) | 0, sealed: false, rotateAt: 0 };
    const u = still ? 0.66 : (t - cyc.t0) / PER;
    let pos: THREE.Vector3 | null = null;
    const nw = local(NEEDS[cyc.need].g);
    const A = (i: number) => local(nodes[(cyc.hop + i) % NA].g);
    const AP = local(approval);
    const recF = local(blocks[slot].g);
    if (u < 0.2) pos = bez(nw, A(0), 0.6, ss(0, 0.2, u));
    else if (u < 0.48) {
      const seg = ((u - 0.2) / 0.28) * 3;
      const k = Math.min(2, Math.floor(seg));
      pos = bez(A(k), A(k + 1), 0.25, ss(0, 1, seg - k));
      nodes[(cyc.hop + k + 1) % NA].heat = 1;
      if (k === 0) nodes[cyc.hop].heat = 1;
    } else if (u < 0.62) pos = bez(A(3), AP, 0.3, ss(0.48, 0.62, u));
    else if (u < 0.7) {
      pos = AP;
      apGlow.scale.setScalar(0.7 + 1.2 * Math.sin(ss(0.62, 0.7, u) * Math.PI));
    } else if (u < 0.84) pos = bez(AP, recF, 0.4, ss(0.7, 0.84, u));
    else if (!cyc.sealed && !still) {
      cyc.sealed = true;
      blocks[slot].flash = 1;
      cyc.rotateAt = t + 500;
    }
    head.visible = !!pos && !still;
    if (pos) {
      head.position.copy(pos);
      hist.unshift(pos.clone());
    } else hist.unshift(hist[0] ?? new THREE.Vector3(0, -99, 0));
    hist.length = TR;
    hist.forEach((h, i) => trPos.set(h ? [h.x, h.y, h.z] : [0, -99, 0], i * 3));
    trGeo.attributes.position.needsUpdate = true;
    trMat.opacity = pos && !still ? 0.7 : Math.max(0, trMat.opacity - 0.05);
    nodes.forEach((n) => {
      n.heat = Math.max(0, n.heat - dt / 900);
      n.h.scale.setScalar(0.55 + n.heat * 0.6);
      n.h.material.opacity = (0.5 + n.heat * 0.5) * intro;
    });
    blocks.forEach((b) => {
      b.flash = Math.max(0, b.flash - dt / 1400);
      const mat = b.e.material as THREE.LineBasicMaterial;
      mat.color.set(b.flash > 0 ? C.brass : C.ink);
      mat.opacity = 0.45 + 0.55 * b.flash;
      b.g.scale.setScalar(1 + 0.35 * b.flash);
    });
    anchors.forEach((a) => a.o.getWorldPosition(a.l.pos));
    approval.getWorldPosition(apL.pos);
    L.update(cam, () => intro * 0.95);
    R!.render(scene, cam);
  }

  return {
    render,
    resize,
    origin: () => {
      const v = new THREE.Vector3();
      NEEDS[0].g.getWorldPosition(v);
      return project(cam, v);
    },
    dispose: () => {
      L.dispose();
      disposeObject(scene);
      disposeRenderer(R);
    },
  };
}
