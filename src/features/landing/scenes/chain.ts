import * as THREE from "three";
import {
  clamp,
  isMobile,
  mulberry,
  pixelRatio,
  sha256Hex,
  shortHash,
  ss,
} from "../lib/math";
import { pointer, pointerActive } from "../lib/pointer";
import { C } from "../theme";
import {
  createRenderer,
  disposeObject,
  disposeRenderer,
  LIGHT,
  points,
  role,
} from "../three/helpers";
import type { Scene, SceneContext } from "./types";

type ChainRecord = {
  n: number;
  ev: string;
  v: string;
  hash: string;
  parent: string;
};
type Block = {
  grp: THREE.Group;
  mesh: THREE.Mesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>;
  edges: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
};
type Link = {
  l: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  A: THREE.Vector3;
  B: THREE.Vector3;
  set: (a: THREE.Vector3, b: THREE.Vector3) => void;
};

// "Written in blocks": the approved block drops into a chain with a validator network.
// "Edit a block" really rehashes it in the browser so the next link visibly breaks.
// Simplified: SHA-256 here, where Ethereum uses Keccak-256 over more data.
export function createChainScene(
  stage: HTMLElement,
  ctx: SceneContext,
): Scene | null {
  const R = createRenderer(role(stage, "gl"));
  if (!R) return null;
  const mob = isMobile();
  const DPR = pixelRatio();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.deep);
  scene.fog = new THREE.Fog(C.deep, 9, mob ? 30 : 38);
  const cam = new THREE.PerspectiveCamera(
    mob ? 55 : 40,
    window.innerWidth / window.innerHeight,
    0.1,
    200,
  );
  scene.add(new THREE.HemisphereLight(C.sky, C.floor, 0.9 * LIGHT));
  const dl = new THREE.DirectionalLight(0xffffff, 0.7 * LIGHT);
  dl.position.set(3, 4, 5);
  scene.add(dl);

  const N = 14;
  const GAP = 2.9;
  const P = (i: number) =>
    new THREE.Vector3(
      Math.sin(i * 0.5) * 1.5,
      Math.cos(i * 0.33) * 0.3,
      -i * GAP,
    );
  const EV = [
    "PROPOSAL_APPROVED",
    "COMMITMENT_ACCEPTED",
    "MISSION_COMPLETED",
    "PROPOSAL_APPROVED",
    "EVENT_LEAD_ACCEPTED",
    "PROPOSAL_REJECTED",
  ];
  const data: ChainRecord[] = [...Array(N)].map((_, i) => ({
    n: 9418262 - i * 3 - (i ? 1 : 0),
    ev: i === 0 ? "PROPOSAL_APPROVED" : EV[i % EV.length],
    v: "lead coordinator",
    hash: "",
    parent: "",
  }));
  let disposed = false;
  const hashOf = (d: ChainRecord) =>
    sha256Hex(JSON.stringify([d.n, d.ev, d.v, d.parent]));
  (async () => {
    let prev = "0".repeat(64);
    for (let i = N - 1; i >= 0 && !disposed; i--) {
      data[i].parent = prev;
      data[i].hash = await hashOf(data[i]);
      prev = data[i].hash;
    }
  })();

  const boxG = new THREE.BoxGeometry(1.5, 1, 0.8);
  const edgeG = new THREE.EdgesGeometry(boxG);
  const blocks: Block[] = data.map((d, i) => {
    const grp = new THREE.Group();
    const mesh = new THREE.Mesh(
      boxG,
      new THREE.MeshLambertMaterial({ color: C.panel2, transparent: true }),
    );
    const edges = new THREE.LineSegments(
      edgeG,
      new THREE.LineBasicMaterial({
        color: C.ink,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const lc = document.createElement("canvas");
    lc.width = 512;
    lc.height = 160;
    const lg = lc.getContext("2d")!;
    const faceTex = new THREE.CanvasTexture(lc);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 0.425),
      new THREE.MeshBasicMaterial({ map: faceTex, transparent: true }),
    );
    face.position.z = 0.405;
    const paintFace = () => {
      lg.clearRect(0, 0, 512, 160);
      lg.font = `600 46px ${ctx.fonts.mono}`;
      lg.fillStyle = C.ink;
      lg.fillText("#" + d.n.toLocaleString("en-MY"), 20, 64);
      lg.font = `500 26px ${ctx.fonts.mono}`;
      lg.fillStyle = C.mute;
      lg.fillText(d.ev, 20, 120);
      faceTex.needsUpdate = true;
    };
    paintFace();
    document.fonts?.ready.then(() => {
      if (!disposed) paintFace();
    });
    grp.add(mesh, edges, face);
    grp.position.copy(P(i));
    scene.add(grp);
    mesh.userData.i = i;
    return { grp, mesh, edges };
  });
  const cylG = new THREE.CylinderGeometry(0.04, 0.04, 1, 10);
  const UP = new THREE.Vector3(0, 1, 0);
  const links: Link[] = [...Array(N - 1)].map((_, i) => {
    const A = P(i).add(new THREE.Vector3(0, 0, -0.4));
    const B = P(i + 1).add(new THREE.Vector3(0, 0, 0.4));
    const l = new THREE.Mesh(
      cylG,
      new THREE.MeshBasicMaterial({
        color: C.brass,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const set = (a: THREE.Vector3, b: THREE.Vector3) => {
      const d = b.clone().sub(a);
      const len = d.length();
      l.position.copy(a).addScaledVector(d, 0.5);
      l.quaternion.setFromUnitVectors(UP, d.normalize());
      l.scale.set(1, len, 1);
    };
    set(A, B);
    scene.add(l);
    return { l, A, B, set };
  });
  // Validator network
  const rnd = mulberry(3);
  const nodes: THREE.Vector3[] = [];
  for (let i = 0; i < (mob ? 28 : 46); i++) {
    const a = rnd() * 6.28,
      r = 2.8 + rnd() * 4,
      z = 4 - rnd() * (N * GAP + 4);
    nodes.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.7, z));
  }
  const nodeMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.05, 10, 10),
    new THREE.MeshBasicMaterial({ color: C.mute }),
    nodes.length,
  );
  nodes.forEach((n, i) =>
    nodeMesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(n.x, n.y, n.z)),
  );
  scene.add(nodeMesh);
  const edges: [number, number][] = [];
  nodes.forEach((n, i) => {
    nodes
      .map((m, j) => [n.distanceTo(m), j] as const)
      .filter(([, j]) => j !== i)
      .sort((a, b) => a[0] - b[0])
      .slice(0, 2)
      .forEach(([, j]) => {
        if (i < j) edges.push([i, j]);
      });
  });
  const ePos: number[] = [];
  edges.forEach(([i, j]) =>
    ePos.push(
      nodes[i].x,
      nodes[i].y,
      nodes[i].z,
      nodes[j].x,
      nodes[j].y,
      nodes[j].z,
    ),
  );
  scene.add(
    new THREE.LineSegments(
      points(ePos),
      new THREE.LineBasicMaterial({
        color: C.mute,
        transparent: true,
        opacity: 0.14,
      }),
    ),
  );
  const puPos = new Float32Array(edges.length * 3);
  const puGeo = new THREE.BufferGeometry();
  puGeo.setAttribute("position", new THREE.BufferAttribute(puPos, 3));
  scene.add(
    new THREE.Points(
      puGeo,
      new THREE.PointsMaterial({
        color: C.sage,
        size: 3 * DPR,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      }),
    ),
  );
  const shockMat = new THREE.MeshBasicMaterial({
    color: C.brass,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64), shockMat);
  shock.rotation.x = -Math.PI / 2;
  scene.add(shock);

  // Hover tooltips and the tamper demo
  const ray = new THREE.Raycaster();
  const tip = role(stage, "tip");
  const status = role(stage, "status");
  const tb = role<HTMLButtonElement>(stage, "tamper");
  const rb = role<HTMLButtonElement>(stage, "restore");
  let hovered = -1;
  let tampered: { k: number; v: string; hash: string } | null = null;
  let focusI = 0;
  const onLeave = () => {
    tip.style.opacity = "0";
  };
  const onTamper = async () => {
    if (tampered) return;
    const k = clamp(Math.round(focusI) + 1, 1, N - 2);
    const d = data[k];
    tampered = { k, v: d.v, hash: d.hash };
    d.v = "agent (auto)";
    d.hash = await hashOf(d);
    if (disposed) return;
    blocks[k].edges.material.color.set(C.warn);
    blocks[k].edges.material.opacity = 1;
    links[k - 1].l.material.color.set(C.warn);
    for (let i = 0; i < k - 1; i++) {
      blocks[i].mesh.material.opacity = 0.35;
      blocks[i].edges.material.opacity = 0.15;
    }
    status.dataset.bad = "";
    status.textContent = `Block #${d.n.toLocaleString("en-MY")} was edited. Its hash no longer matches the next block.`;
    tb.hidden = true;
    rb.hidden = false;
    rb.focus();
  };
  const onRestore = () => {
    if (!tampered) return;
    const { k, v, hash } = tampered;
    data[k].v = v;
    data[k].hash = hash;
    blocks.forEach((b) => {
      b.edges.material.color.set(C.ink);
      b.edges.material.opacity = 0.85;
      b.mesh.material.opacity = 1;
    });
    links.forEach((l) => l.l.material.color.set(C.brass));
    delete status.dataset.bad;
    status.textContent = "Restored. Every link matches.";
    tampered = null;
    hovered = -1;
    rb.hidden = true;
    tb.hidden = false;
    tb.focus();
  };
  stage.addEventListener("pointerleave", onLeave);
  tb.addEventListener("click", onTamper);
  rb.addEventListener("click", onRestore);

  function resize() {
    R!.setSize(window.innerWidth, window.innerHeight);
    cam.aspect = window.innerWidth / window.innerHeight;
    cam.updateProjectionMatrix();
  }
  const tgt = new THREE.Vector3();
  const camP = new THREE.Vector3();
  const zero = "0".repeat(64);
  cam.position.set(3.2, 1.5, 4.6);

  function render(p: number, t: number) {
    const drop = ss(0, 0.16, p);
    const bounce = 1 - Math.pow(1 - drop, 3);
    const b0 = blocks[0].grp;
    b0.position.copy(P(0));
    b0.position.y += (1 - bounce) * 7;
    b0.rotation.z = (1 - bounce) * 0.6;
    const land = ss(0.15, 0.3, p);
    shock.position.copy(P(0)).add(new THREE.Vector3(0, -0.5, 0));
    shock.scale.setScalar(0.8 + land * 3.5);
    shockMat.opacity = land > 0 && land < 1 ? (1 - land) * 0.8 : 0;
    links[0].l.material.opacity = 0.9 * ss(0.15, 0.2, p);
    focusI = ss(0.18, 1, p) * (N - 5);
    const i0 = Math.floor(focusI);
    tgt.copy(P(i0)).lerp(P(i0 + 1), focusI - i0);
    const jit = tampered ? Math.sin(t * 0.05) * 0.06 : 0;
    links.forEach((l, i) => {
      if (tampered && i === tampered.k - 1) {
        const a = l.A.clone();
        const b = l.A.clone().lerp(l.B, 0.38);
        b.y += 0.18 + jit;
        b.x += jit;
        l.set(a, b);
      } else l.set(l.A, l.B);
    });
    camP.set(
      tgt.x + (mob ? 2.2 : 3.2) + pointer.nx * 0.5,
      tgt.y + 1.5 + pointer.ny * 0.4,
      tgt.z + (mob ? 6.2 : 4.6),
    );
    cam.position.lerp(camP, 0.12);
    cam.lookAt(tgt.x, tgt.y, tgt.z - 1.2);
    edges.forEach(([i, j], k) => {
      const u = (t * 0.0004 + k * 0.37) % 1;
      const A = nodes[i],
        B = nodes[j];
      puPos.set(
        [A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u, A.z + (B.z - A.z) * u],
        k * 3,
      );
    });
    puGeo.attributes.position.needsUpdate = true;
    if (pointerActive(4000) && !isMobile()) {
      ray.setFromCamera(new THREE.Vector2(pointer.nx, pointer.ny), cam);
      const hit = ray.intersectObjects(blocks.map((b) => b.mesh))[0];
      const hi: number = hit ? hit.object.userData.i : -1;
      if (hi !== hovered) {
        if (hovered >= 0 && !(tampered && tampered.k === hovered))
          blocks[hovered].edges.material.color.set(C.ink);
        hovered = hi;
        if (hi >= 0 && !(tampered && tampered.k === hi))
          blocks[hi].edges.material.color.set(C.brass);
      }
      if (hi >= 0) {
        const d = data[hi];
        tip.innerHTML = `<b>#${d.n.toLocaleString("en-MY")}</b> · ${d.ev}<br>hash ${shortHash(d.hash || zero)}<br>parent ${shortHash(d.parent || zero)}`;
        tip.style.opacity = "1";
        tip.style.transform = `translate(${pointer.x + 16}px,${pointer.y + 16}px)`;
      } else tip.style.opacity = "0";
    }
    R!.render(scene, cam);
  }

  return {
    render,
    resize,
    origin: () => null,
    dispose: () => {
      disposed = true;
      stage.removeEventListener("pointerleave", onLeave);
      tb.removeEventListener("click", onTamper);
      rb.removeEventListener("click", onRestore);
      disposeObject(scene);
      disposeRenderer(R);
    },
  };
}
