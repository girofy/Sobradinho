// Vídeo: "1.000 bois na barragem de Sobradinho". Tudo é função pura do tempo: window.R(t)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildWorld, TRACK_END, MORRO, WATER_Y } from '../src/v2/barragem/world';
import { loadModels, _internals } from '../src/v2/laco/models';
import { makeRider } from './rider';
import WORDS from './words.json';

const W = 1080, H = 1920;
const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
Math.random = rng(7);

// ---------------- renderer / cena ----------------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.domElement.style.width = W + 'px'; renderer.domElement.style.height = H + 'px';
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('c')!.appendChild(renderer.domElement);
const scene = new THREE.Scene();
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5; pm.dispose(); }
const world = buildWorld(scene, 'high', { faixas: false });
const camera = new THREE.PerspectiveCamera(60, W / H, 0.5, 9000);

// ---------------- trajeto do rebanho ----------------
const GATE = 314, V = 47, ARCH = TRACK_END, TURN = -1.1;
// depois do arco, a manada faz a curva pra esquerda em direção à cidade
const PT: { x: number; s: number; f: number }[] = [{ x: 0, s: ARCH, f: 0 }];
for (let i = 1; i <= 900; i++) { const p = PT[i - 1]; const f = TURN * sm(0, 70, i); PT.push({ x: p.x + Math.sin(f), s: p.s + Math.cos(f), f }); }
function pathAt(L: number) {
  if (L <= ARCH) return { x: 0, s: L, f: 0 };
  const d = Math.min(899.99, L - ARCH); const i = Math.floor(d), k = d - i; const a = PT[i], b = PT[i + 1];
  return { x: lerp(a.x, b.x, k), s: lerp(a.s, b.s, k), f: lerp(a.f, b.f, k) };
}
/** ponto do mundo: distância L ao longo da trilha, deslocamento lateral e altura */
const _p = new THREE.Vector3();
function P(L: number, lat: number, y: number, out = _p) { const p = pathAt(L); out.set(p.x + Math.cos(p.f) * lat, y, -(p.s - Math.sin(p.f) * lat)); return out; }

// quando cada boi nasce: 100 em 10.06, 500 em 11.92, 1000 em 15.5 (tempo da simulação)
const NB = 1000;
const CURVE: [number, number][] = [[9.2, 0], [10.06, 100], [11.92, 500], [15.5, 1000]];
const spawnT = (i: number) => { for (let k = 1; k < CURVE.length; k++) if (i <= CURVE[k][1]) { const [t0, n0] = CURVE[k - 1], [t1, n1] = CURVE[k]; return lerp(t0, t1, (i - n0) / (n1 - n0)); } return 15.5; };
// tempo da simulação (σ): o gancho do começo mostra o rebanho adiantado; depois "volta" e a simulação começa
const sigma = (t: number) => (t < 9.0 ? 12.5 + t : t < 26.2 ? t : 26.2 + 0.32 * (t - 26.2));
const headL = (sg: number) => GATE + V * (sg - 9.2);

// ---------------- boi de baixo custo (instanciado, pernas no shader) ----------------
const U = { uT: { value: 0 } };
function bullGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, col: number, leg = 0, pivot: [number, number, number] = [0, 0, 0], ph = 0) => {
    const ng = g.index ? g.toNonIndexed() : g; const n = ng.attributes.position.count; const c = new THREE.Color(col);
    ng.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    ng.setAttribute('aPivot', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => pivot).flat(), 3));
    ng.setAttribute('aLeg', new THREE.Float32BufferAttribute(new Float32Array(n).fill(leg), 1));
    ng.setAttribute('aLegPh', new THREE.Float32BufferAttribute(new Float32Array(n).fill(ph), 1));
    ng.deleteAttribute('uv'); parts.push(ng);
  };
  const ell = (rx: number, ry: number, rz: number, x: number, y: number, z: number, col: number, seg = 10) => { const g = new THREE.SphereGeometry(1, seg, seg - 3); g.scale(rx, ry, rz); g.translate(x, y, z); add(g, col); };
  ell(0.62, 0.6, 1.5, 0, 1.55, 0.1, 0xffffff);                    // tronco
  ell(0.4, 0.38, 0.5, 0, 2.0, -0.55, 0xf2f0ea, 8);                  // cupim
  ell(0.42, 0.4, 0.5, 0, 1.55, -1.45, 0xd8d2c6, 8);                 // pescoço
  ell(0.3, 0.3, 0.46, 0, 1.45, -2.0, 0xc9c2b4, 8);                  // cabeça
  ell(0.22, 0.2, 0.2, 0, 1.36, -2.35, 0x3b3430, 6);                 // focinho
  const horn = (sx: number) => { const g = new THREE.ConeGeometry(0.07, 0.62, 5); g.rotateZ(sx * 1.05); g.translate(sx * 0.42, 1.78, -1.95); add(g, 0xe6dbc0); };
  horn(-1); horn(1);
  const ear = (sx: number) => { const g = new THREE.SphereGeometry(1, 6, 4); g.scale(0.2, 0.1, 0.3); g.translate(sx * 0.42, 1.62, -1.8); add(g, 0xb5aea3); };
  ear(-1); ear(1);
  const tail = new THREE.CylinderGeometry(0.05, 0.03, 1.2, 4); tail.rotateX(0.3); tail.translate(0, 1.2, 1.7); add(tail, 0x6b6560);
  const legs: [number, number, number][] = [[-0.38, -0.95, 0], [0.38, -0.95, 0.5], [-0.38, 1.0, 1.4], [0.38, 1.0, 1.9]];
  for (const [lx, lz, ph] of legs) {
    const g = new THREE.CylinderGeometry(0.15, 0.1, 1.4, 5); g.translate(lx, 1.15 - 0.7, lz + 0.05); add(g, 0xe3ddd0, 1, [lx, 1.15, lz], ph);
    const h = new THREE.CylinderGeometry(0.12, 0.13, 0.22, 5); h.translate(lx, 0.11, lz + 0.05); add(h, 0x2b2622, 1, [lx, 1.15, lz], ph);
  }
  return mergeGeometries(parts)!;
}
const herdMat = new THREE.MeshLambertMaterial({ vertexColors: true });
herdMat.onBeforeCompile = (sh) => {
  sh.uniforms.uT = U.uT;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPivot; attribute float aLeg; attribute float aLegPh; attribute float aPh; uniform float uT;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = uT * 14.0 + aPh;
      if (aLeg > 0.5) { float a = sin(ph + aLegPh) * 0.85; vec3 p = position - aPivot; float c = cos(a), s = sin(a); transformed = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c) + aPivot; }
      transformed.y += abs(sin(ph * 0.5)) * 0.18;`);
};
const herd = new THREE.InstancedMesh(bullGeo(), herdMat, NB); herd.frustumCulled = false; herd.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const phA = new Float32Array(NB); const rr = rng(11);
const lat0 = new Float32Array(NB), jit = new Float32Array(NB), yawJ = new Float32Array(NB), sT = new Float32Array(NB);
const pal = [0xf1ece0, 0xe4ddcf, 0xcfc8ba, 0xb5aea3, 0x9b7a5a, 0x57504a];
for (let i = 0; i < NB; i++) {
  phA[i] = rr() * 6.283; const lane = i % 16; lat0[i] = lerp(-7.2, 7.2, lane / 15) + (rr() - 0.5) * 0.7; jit[i] = (rr() - 0.5) * 2.2; yawJ[i] = (rr() - 0.5) * 0.12; sT[i] = spawnT(i);
  const r = rr(); herd.setColorAt(i, new THREE.Color(r < 0.5 ? pal[0] : r < 0.75 ? pal[1] : r < 0.88 ? pal[2] : r < 0.95 ? pal[3] : r < 0.985 ? pal[4] : pal[5]));
}
herd.geometry.setAttribute('aPh', new THREE.InstancedBufferAttribute(phA, 1));
scene.add(herd);
const blob = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a1208, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), NB);
blob.frustumCulled = false; scene.add(blob);

// ---------------- bois e vaqueiro de verdade (modelos GLB) perto da câmera ----------------
const HERO = 24;
type Hero = { group: THREE.Group; set: (sg: number) => void };
function makeBull(gold: boolean, off: number): Hero {
  const { cache, prep, fit, clip } = _internals(); const { root, bones, clips } = prep(cache.bull, 'bull');
  if (gold) root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const ms = Array.isArray(m.material) ? m.material : [m.material]; ms.forEach((s) => { const x = s as THREE.MeshStandardMaterial; if (x.name === 'Main') { x.color.setHex(0xf0b72f); x.emissive.setHex(0x4a2e00); x.roughness = 0.35; x.metalness = 0.55; } if (x.name === 'Main_Light') { x.color.setHex(0xffd36b); x.emissive.setHex(0x3a2400); x.metalness = 0.4; } }); });
  const g = new THREE.Group(); const inner = new THREE.Group(); g.add(inner); fit(inner, root, bones.Head, gold ? 4.6 : 3.9, 'z');
  const mixer = new THREE.AnimationMixer(root); mixer.clipAction(clip(clips, 'Gallop')!).play();
  return { group: g, set: (sg) => mixer.setTime(sg * 3.0 + off) };
}
const heroes: Hero[] = []; let gold: Hero, rider: ReturnType<typeof makeRider>;

// ---------------- poeira ----------------
const NP = 2400, DT_E = 0.0105, LIFE = 3.6, PUFF0 = 7.0;
const dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xd2b88c, transparent: true, opacity: 0.25, depthWrite: false, emissive: 0x6b5a3e }), NP);
dust.frustumCulled = false; scene.add(dust);
const dPos = Array.from({ length: NP }, (_, j) => { const r = rng(1000 + j); return { back: r() * 170, lat: (r() - 0.5) * 17, rise: 3 + r() * 6, sz: 3 + r() * 3.5, rot: r() * 6, dr: (r() - 0.5) * 6 }; });

// ---------------- cidade no platô depois do arco ----------------
const plateau = new THREE.Mesh(new THREE.BoxGeometry(380, 24, 230), new THREE.MeshLambertMaterial({ color: 0xbfa877 }));
plateau.position.set(-176, -12.05, -1085); scene.add(plateau);
{
  const r = rng(99); const hm: THREE.Matrix4[] = [], rm: THREE.Matrix4[] = [], hc: THREE.Color[] = [];
  const cols = [0xf3e7c9, 0xe9dfcf, 0xd9b99b, 0xc9d6c7, 0xe8c9a0, 0xdfe6ee].map((c) => new THREE.Color(c));
  for (let d = 70; d < 480; d += 11) for (const side of [-1, 1]) for (const off of [22, 44, 68, 92]) {
    if (r() < 0.25) continue;
    const lat = side * (off + r() * 8), L = ARCH + d + r() * 6; const p = pathAt(L); const x = p.x + Math.cos(p.f) * lat, s = p.s - Math.sin(p.f) * lat;
    if (x < -330 || x > -6 || s < 1015 || s > 1185) continue;
    const sx = 5.5 + r() * 3.5, sy = 3 + r() * 1.2, sz = 6 + r() * 3.5, ry = -p.f;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, sy / 2, -s), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz)); hm.push(m); hc.push(cols[(r() * cols.length) | 0]);
    rm.push(new THREE.Matrix4().compose(new THREE.Vector3(x, sy + 1.2, -s), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry + Math.PI / 4), new THREE.Vector3(sx * 0.82, 2.4, sz * 0.82)));
  }
  const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), hm.length);
  const roofs = new THREE.InstancedMesh(new THREE.ConeGeometry(0.72, 1, 4), new THREE.MeshLambertMaterial({ color: 0xb5532f }), rm.length);
  hm.forEach((m, i) => { houses.setMatrixAt(i, m); houses.setColorAt(i, hc[i]); roofs.setMatrixAt(i, rm[i]); }); scene.add(houses, roofs);
}
{ const r = rng(55); const sm4: THREE.Matrix4[] = []; const sc: THREE.Color[] = []; const gs = [0x6b8a3a, 0x7d9447, 0x5a7a33, 0x8a8f4a].map((c) => new THREE.Color(c));
  for (let i = 0; i < 900 && sm4.length < 260; i++) { const x = -340 + r() * 330, s0 = 1006 + r() * 180; const k = 0.7 + r() * 1.2; let near = 1e9; for (let q = 0; q < 700; q += 8) near = Math.min(near, Math.hypot(x - PT[q].x, s0 - PT[q].s)); if (near < 34) continue; sm4.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.2, -s0), new THREE.Quaternion(), new THREE.Vector3(k, k * 0.6, k))); sc.push(gs[(r() * 4) | 0]); }
  const sh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), sm4.length); sm4.forEach((m, i) => { sh.setMatrixAt(i, m); sh.setColorAt(i, sc[i]); }); scene.add(sh); }
// ---------------- guindaste (balança com a manada) ----------------
const crane = new THREE.Group();
{
  const yel = new THREE.MeshLambertMaterial({ color: 0xe8ac1a }), dark = new THREE.MeshLambertMaterial({ color: 0x3a3a3a }), org = new THREE.MeshLambertMaterial({ color: 0xd9581e });
  const tw = new THREE.Mesh(new THREE.BoxGeometry(2.2, 62, 2.2), yel); tw.position.y = 31; crane.add(tw);
  for (let y = 4; y < 60; y += 4) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.4, 0.4), yel); b.position.y = y; crane.add(b); }
  const jib = new THREE.Group(); jib.position.y = 62; crane.add(jib); (crane as any).jib = jib;
  const j = new THREE.Mesh(new THREE.BoxGeometry(46, 1.6, 1.8), yel); j.position.x = 10; jib.add(j);
  const cw = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 3), dark); cw.position.set(-16, -1.2, 0); jib.add(cw);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), org); cab.position.set(-3, 2.2, 0); jib.add(cab);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 24, 4), dark); cable.position.set(26, -12, 0); jib.add(cable);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 2.4), org); hook.position.set(26, -24.5, 0); jib.add(hook);
  const base = new THREE.Mesh(new THREE.BoxGeometry(9, 2, 9), dark); base.position.y = 1; crane.add(base);
  crane.position.set(15, -5.5, -852); scene.add(crane);
}
const arch = world.group.children.find((o) => o.type === 'Group' && Math.abs(o.position.z + TRACK_END) < 0.01 && o.position.x === 0) as THREE.Object3D | undefined;
// brilho atrás da cruz
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; const g = x.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,250,225,1)'); g.addColorStop(0.3, 'rgba(255,238,190,.45)'); g.addColorStop(1, 'rgba(255,230,170,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
glow.material.opacity = 0.4; glow.scale.set(70, 70, 1); glow.position.set(MORRO.x - 10, WATER_Y + MORRO.h + 18, -MORRO.s + 8); scene.add(glow);

// ---------------- câmera ----------------
type K = { a: number[]; l: number[]; fov: number };
type Shot = { t0: number; t1: number; kind: 'rel' | 'abs' | 'track' | 'rider'; from: K; to: K };
const R2 = (a: number[], l: number[], fov: number): K => ({ a, l, fov });
const SHOTS: Shot[] = [
  { t0: 0, t1: 3.0, kind: 'rel', from: R2([-22, 1.0, 2.2], [8, 0, 1.7], 60), to: R2([-10, -0.4, 1.9], [10, 0, 1.8], 66) },
  { t0: 3.0, t1: 6.4, kind: 'rel', from: R2([110, 24, 72], [45, 0, 0], 58), to: R2([60, 14, 50], [10, 0, 0], 62) },
  { t0: 6.4, t1: 9.0, kind: 'rel', from: R2([40, 26, 8], [30, 0, 2], 58), to: R2([28, 22, 6.5], [26, 0, 2], 60) },
  { t0: 9.0, t1: 12.7, kind: 'abs', from: R2([-16, 4.0, -372], [3, 2.2, -420], 64), to: R2([-15, 4.6, -372], [4, 2.4, -450], 68) },
  { t0: 12.7, t1: 14.4, kind: 'rel', from: R2([-26, 2.2, 2.2], [4, 0, 1.7], 60), to: R2([-14, 1.4, 1.9], [4, 0, 1.8], 66) },
  { t0: 14.4, t1: 18.3, kind: 'rel', from: R2([80, 30, 34], [60, 0, 4], 62), to: R2([120, 34, 44], [90, 0, 4], 62) },
  { t0: 18.3, t1: 21.9, kind: 'abs', from: R2([-22, 3.4, -852], [14, 15, -852], 78), to: R2([-21, 3.8, -852], [14, 18, -852], 76) },
  { t0: 21.9, t1: 24.85, kind: 'abs', from: R2([3, 3.4, -1034], [0, 5, -1000], 68), to: R2([-3, 3.8, -1028], [0, 4, -1000], 72) },
  { t0: 24.85, t1: 26.3, kind: 'abs', from: R2([-72, 190, -1285], [-60, 174, -1420], 34), to: R2([-68, 191, -1295], [-60, 175, -1420], 26) },
  { t0: 26.3, t1: 28.7, kind: 'rel', from: R2([60, 18, 30], [30, -6, 0], 60), to: R2([20, 22, 26], [10, -10, 0], 64) },
  { t0: 28.7, t1: 30.4, kind: 'track', from: R2([-70, 90, -930], [10, 0, 0], 56), to: R2([-110, 70, -960], [10, 0, 0], 52) },
  { t0: 30.4, t1: 32.55, kind: 'rider', from: R2([-10, 1.6, 1.7], [0, 0, 1.7], 58), to: R2([-6.5, 1.2, 1.6], [0, 0, 1.7], 54) },
  { t0: 32.55, t1: 37, kind: 'rider', from: R2([8, 1.8, 3.2], [-11, 0, 2.2], 62), to: R2([5.5, 1.4, 2.8], [-13, 0, 2.2], 58) },
];
const riderL = (hl: number, t: number) => hl + 32 + 3 * sm(30, 33, t);
const _c = new THREE.Vector3(), _t = new THREE.Vector3();
function aim(t: number) {
  const sh = SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];
  const k = sm(0, 1, (t - sh.t0) / (sh.t1 - sh.t0));
  const mix = (a: number[], b: number[]) => a.map((v, i) => lerp(v, b[i], k));
  const a = mix(sh.from.a, sh.to.a), l = mix(sh.from.l, sh.to.l), fov = lerp(sh.from.fov, sh.to.fov, k);
  const hl = headL(sigma(t));
  if (sh.kind === 'rel') { P(hl - a[0], a[1], a[2], _c); P(hl - l[0], l[1], l[2], _t); }
  else if (sh.kind === 'rider') { const rl = riderL(hl, t); P(rl - a[0], a[1], a[2], _c); P(rl - l[0], l[1], l[2], _t); }
  else if (sh.kind === 'track') { _c.set(a[0], a[1], a[2]); P(hl - l[0], l[1], l[2], _t); }
  else { _c.set(a[0], a[1], a[2]); _t.set(l[0], l[1], l[2]); }
  return { fov, shot: sh };
}
const shakeA = (t: number) => 0.012 + 0.34 * sm(12.7, 14.2, t) * (1 - 0.35 * sm(14.6, 18, t)) + 0.5 * Math.exp(-Math.pow((t - 24.0) / 0.35, 2)) + 0.05 * sm(24.9, 25.5, t) - 0.3 * sm(26.3, 27, t) * sm(0, 1, 1) * 0.0;

// ---------------- legenda ----------------
const FIX: Record<string, string> = { 'guindache': 'guindaste', 'Boidourado,': 'Boi Dourado,', 'Laço': 'Laço' };
const wl = (WORDS as [string, number, number][]).map(([w, a, b]) => [FIX[w] ?? w, a, b] as [string, number, number]);
const groups: [string, number, number][][] = []; { let cur: [string, number, number][] = []; for (const w of wl) { cur.push(w); const end = /[.,?!]$/.test(w[0]); if (cur.length >= 4 || (end && cur.length >= 2)) { groups.push(cur); cur = []; } } if (cur.length) groups.push(cur); }
const $ = (id: string) => document.getElementById(id)!;
const elCap = $('cap'), elTag = $('tag'), elTimer = $('timer'), elTn = $('tn'), elCount = $('count'), elCn = $('cn'), elBig = $('big'), elCta = $('cta'), elFlash = $('flash');
let lastCap = '';
function caption(t: number) {
  let g = groups.find((gg) => t >= gg[0][1] - 0.05 && t < gg[gg.length - 1][2] + 0.28);
  if (!g) { if (lastCap !== '') { elCap.innerHTML = ''; lastCap = ''; } return; }
  let act = 0; g.forEach((w, i) => { if (t >= w[1]) act = i; });
  const html = '<span class="pill">' + g.map((w, i) => `<span class="${i === act ? 'a' : 'w'}">${w[0]}</span>`).join(' ') + '</span>';
  if (html !== lastCap) { elCap.innerHTML = html; lastCap = html; }
}
const pop = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k < 1 ? 1 + 0.35 * Math.sin(k * Math.PI) * (1 - k) + (1 - k) * -0.4 : 1; };
function overlays(t: number) {
  // tag SIMULAÇÃO
  const tg = sm(7.5, 7.75, t) * (1 - sm(25.9, 26.2, t)); elTag.style.opacity = String(tg); elTag.style.transform = `scale(${t < 8.3 ? pop((t - 7.5) / 0.4) : 1})`;
  elTag.style.left = t < 8.9 ? '54px' : '54px';
  // timer (segundos da simulação)
  const marks: [number, number][] = [[9.4, 1], [11.4, 3], [14.84, 5], [18.96, 7], [21.3, 9], [23.2, 10]]; let n = 0; marks.forEach(([tt, v]) => { if (t >= tt) n = v; });
  elTimer.style.opacity = String(sm(9.3, 9.45, t) * (1 - sm(24.9, 25.2, t))); elTn.textContent = String(n); elTn.style.color = n >= 9 ? '#ff4d4d' : '#F3B945';
  // contador de bois
  const cnt = t < 9.4 ? 0 : t < 10.06 ? lerp(0, 100, (t - 9.4) / 0.66) : t < 11.92 ? lerp(100, 500, (t - 10.06) / 1.86) : t < 15.5 ? lerp(500, 1000, sm(11.92, 15.5, t)) : 1000;
  elCount.style.opacity = String(sm(9.4, 9.6, t) * (1 - sm(17.9, 18.4, t))); elCn.textContent = Math.round(cnt).toLocaleString('pt-BR');
  // texto grande
  let big = '', bk = 0, bo = 1;
  if (t >= 1.1 && t < 3.3) { big = `1.000 BOIS<small>NA BARRAGEM</small>`; bk = (t - 1.1) / 0.35; bo = 1 - sm(3.0, 3.3, t); }
  else if (t >= 24.35 && t < 25.2) { big = `<span style="font-size:124px">O QUE SOBROU<br>DE PÉ?</span>`; bk = (t - 24.35) / 0.3; bo = 1 - sm(24.95, 25.2, t); }
  else if (t >= 25.28 && t < 26.3) { big = `SÓ A CRUZ<small>✝</small>`; bk = (t - 25.28) / 0.3; bo = 1 - sm(26.0, 26.3, t); }
  else if (t >= 28.7 && t < 30.2) { big = `RUMO À<br>CIDADE<small>SOBRADINHO</small>`; bk = (t - 28.7) / 0.35; bo = 1 - sm(29.9, 30.2, t); }
  elBig.innerHTML = big; elBig.style.opacity = String(big ? bo : 0); elBig.style.transform = `scale(${pop(bk)})`;
  // CTA
  const c = sm(32.6, 32.95, t);
  if (c > 0 && !elCta.innerHTML) elCta.innerHTML = `<div class="t">LAÇO<br><i>BOI DOURADO</i></div><div class="b">JOGO NO LINK DA BIO</div><div class="p">PARTE 2 AMANHÃ</div>`;
  elCta.style.opacity = String(c); elCta.style.transform = `scale(${0.94 + 0.06 * c})`;
  // flash nos cortes e no "rewind"
  let fl = 0; for (const s of SHOTS) fl = Math.max(fl, 0.5 * Math.exp(-Math.pow((t - s.t0) / 0.05, 2)) * (s.t0 > 0 ? 1 : 0));
  fl = Math.max(fl, 0.9 * sm(8.55, 9.0, t) * (1 - sm(9.0, 9.35, t)));
  elFlash.style.opacity = String(fl);
}

// ---------------- quadro ----------------
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), P3 = new THREE.Vector3(), HID = new THREE.Matrix4().makeScale(0, 0, 0);
let ready = false;
async function init() {
  const ok = await loadModels(); if (!ok) throw new Error('modelos não carregaram');
  for (let i = 0; i < HERO; i++) { const h = makeBull(false, i * 0.37); scene.add(h.group); heroes.push(h); }
  gold = makeBull(true, 0); scene.add(gold.group); rider = makeRider(); scene.add(rider.group); ready = true;
}
function render(t: number) {
  const sg = sigma(t); U.uT.value = sg; const hl = headL(sg);
  // câmera
  const { fov } = aim(t); const A = shakeA(t);
  const sh = (f: number, ph: number) => Math.sin(t * f + ph) + 0.6 * Math.sin(t * f * 1.9 + ph * 2);
  _c.x += sh(23, 0) * A * 0.5; _c.y += sh(31, 1) * A * 0.4; _c.z += sh(27, 2) * A * 0.5;
  camera.fov = fov; camera.updateProjectionMatrix(); camera.position.copy(_c); camera.up.set(0, 1, 0); camera.lookAt(_t);
  camera.rotation.z += sh(19, 3) * A * 0.012;
  const fz = (SHOTS.find((s) => t >= s.t0 && t < s.t1)?.kind === 'abs') ? _t.z : -(hl);

  // rebanho
  for (let i = 0; i < NB; i++) {
    if (sg < sT[i]) { herd.setMatrixAt(i, HID); blob.setMatrixAt(i, HID); if (i < HERO) heroes[i].group.visible = false; continue; }
    const L = GATE + V * (sg - sT[i]) + jit[i]; const p = pathAt(L); const lat = lat0[i] + Math.sin(sg * 1.3 + i) * 0.25;
    P3.set(p.x + Math.cos(p.f) * lat, 0, -(p.s - Math.sin(p.f) * lat));
    const yaw = -p.f + yawJ[i]; Q.setFromAxisAngle(UP, yaw);
    if (i < HERO) { const h = heroes[i]; h.group.visible = true; h.group.position.set(P3.x, 0, P3.z); h.group.quaternion.copy(Q); h.set(sg); herd.setMatrixAt(i, HID); }
    else herd.setMatrixAt(i, M4.compose(P3, Q, S3.set(1, 1, 1)));
    blob.setMatrixAt(i, M4.compose(P3.setY(0.07), Q, S3.set(0.95, 1, 2.1)));
  }
  herd.instanceMatrix.needsUpdate = true; blob.instanceMatrix.needsUpdate = true;
  // poeira
  const boost = 1 + 0.25 * sm(14.4, 16.5, t) + 0.55 * sm(16.8, 17.8, t) * (1 - 0.5 * sm(21, 24, t));
  for (let j = 0; j < NP; j++) {
    const te = PUFF0 + j * DT_E * 1.0; const age = sg - te;
    if (te > 31 || age < 0 || age > LIFE || te < 8.0) { dust.setMatrixAt(j, HID); continue; }
    const d = dPos[j]; const k = age / LIFE; const L = headL(te) - Math.min(d.back, 25 + (te - 9.2) * 11);
    if (L < GATE + 8) { dust.setMatrixAt(j, HID); continue; }
    P(L, d.lat * (1 + k * 0.6), 0.6 + d.rise * k + (k * d.dr * 0.4));
    const dc = _p.distanceTo(camera.position);
    const sz = d.sz * 0.8 * (0.6 + 1.9 * Math.sqrt(k)) * boost * (1 - 0.25 * sm(0.75, 1, k)) * sm(16, 46, dc);
    dust.setMatrixAt(j, M4.compose(_p, Q.setFromAxisAngle(UP, d.rot + k), S3.set(sz, sz * 0.7, sz)));
  }
  dust.instanceMatrix.needsUpdate = true;
  // guindaste balança com a manada
  const near = Math.exp(-Math.pow((hl - 852) / 140, 2)); const jib = (crane as any).jib as THREE.Object3D;
  crane.rotation.z = Math.sin(t * 9.0) * 0.012 * (0.3 + 3.2 * near) * sm(17.5, 19.5, t); crane.rotation.x = Math.sin(t * 7.3 + 1) * 0.01 * (0.3 + 3.2 * near) * sm(17.5, 19.5, t);
  jib.rotation.y = 0.35 + Math.sin(t * 2.6) * 0.07 * (0.2 + 2.2 * near);
  // arco da porteira cai
  if (arch) { const ta = 9.2 + (ARCH - GATE) / V; const x = (sg - ta - 0.05) / 0.6; const a = x <= 0 ? 0 : x < 1 ? -1.47 * x * x : -1.47 + 0.05 * Math.exp(-(x - 1) * 5) * Math.sin((x - 1) * 22); arch.rotation.x = a; }
  // vaqueiro + boi dourado só no final
  const showR = t >= 29.8; rider.group.visible = showR; gold.group.visible = showR;
  if (showR) {
    const Lr = riderL(hl, t); const p = pathAt(Lr); rider.group.position.set(p.x, 0, -p.s); rider.group.rotation.y = -p.f; rider.update(sg, 3.0, t >= 31.0 ? 1 : 0, 0);
    const Lg = Lr + 12 + 2 * sm(32, 36, t); const pg = pathAt(Lg); gold.group.position.set(pg.x, 0, -pg.s); gold.group.rotation.y = -pg.f; gold.set(sg);
  }
  world.update(t, 1 / 30, fz);
  overlays(t); caption(t);
  renderer.render(scene, camera);
}
(window as any).R = async (t: number) => { if (!ready) await init(); render(t); return true; };
(window as any).initVideo = init;
