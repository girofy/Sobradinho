// Parte 2: o vaqueiro agarrado no laço do boi dourado. window.R(t) puro.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildWorld, TRACK_END } from '../src/v2/barragem/world';
import { loadModels, _internals } from '../src/v2/laco/models';
import { makeRider } from './rider';
import WORDS from './words_laco.json';

const W = 1080, H = 1920;
const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
Math.random = rng(7);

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
const ARCH = TRACK_END, V = 47, T_STOP = 23.7, T_TURN = 26.0, T_CHARGE = 27.9, LEN = 16;

// ---- relógio de movimento: D(t) = distância andada; G(t) = relógio da passada ----
const STEP = 0.01, NS = 4200; const Dt = new Float32Array(NS + 1), Gt = new Float32Array(NS + 1);
const speed = (t: number) => V * (1 - sm(T_STOP - 0.7, T_STOP + 0.25, t));
for (let i = 1; i <= NS; i++) { const t = i * STEP; Dt[i] = Dt[i - 1] + speed(t) * STEP; Gt[i] = Gt[i - 1] + (0.1 + 0.9 * speed(t) / V) * STEP; }
const at = (a: Float32Array, t: number) => { const x = Math.min(NS - 1, Math.max(0, t / STEP)); const i = Math.floor(x); return lerp(a[i], a[i + 1], x - i); };
const Dtot = Dt[Math.round(T_STOP * 100) + 100];
const Lgold0 = (t: number) => ARCH - (Dtot - at(Dt, t));     // boi dourado (fica no arco)
const Lrider = (t: number) => Lgold0(t) - LEN;

// ---- boi instanciado ----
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
  ell(0.62, 0.6, 1.5, 0, 1.55, 0.1, 0xffffff); ell(0.4, 0.38, 0.5, 0, 2.0, -0.55, 0xf2f0ea, 8); ell(0.42, 0.4, 0.5, 0, 1.55, -1.45, 0xd8d2c6, 8);
  ell(0.3, 0.3, 0.46, 0, 1.45, -2.0, 0xc9c2b4, 8); ell(0.22, 0.2, 0.2, 0, 1.36, -2.35, 0x3b3430, 6);
  const horn = (sx: number) => { const g = new THREE.ConeGeometry(0.07, 0.62, 5); g.rotateZ(sx * 1.05); g.translate(sx * 0.42, 1.78, -1.95); add(g, 0xe6dbc0); }; horn(-1); horn(1);
  const tail = new THREE.CylinderGeometry(0.05, 0.03, 1.2, 4); tail.rotateX(0.3); tail.translate(0, 1.2, 1.7); add(tail, 0x6b6560);
  for (const [lx, lz, ph] of [[-0.38, -0.95, 0], [0.38, -0.95, 0.5], [-0.38, 1.0, 1.4], [0.38, 1.0, 1.9]] as [number, number, number][]) {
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
const NB = 700, HERO = 14;
const herd = new THREE.InstancedMesh(bullGeo(), herdMat, NB); herd.frustumCulled = false;
const phA = new Float32Array(NB), lat0 = new Float32Array(NB), back0 = new Float32Array(NB), yawJ = new Float32Array(NB); const rr = rng(11);
const pal = [0xf1ece0, 0xe4ddcf, 0xcfc8ba, 0xb5aea3, 0x9b7a5a, 0x57504a];
for (let i = 0; i < NB; i++) {
  phA[i] = rr() * 6.283; lat0[i] = lerp(-7.2, 7.2, (i % 14) / 13) + (rr() - 0.5) * 0.7; back0[i] = 34 + Math.floor(i / 14) * 3.8 + (rr() - 0.5) * 2.2 + (i % 2) * 1.6; yawJ[i] = (rr() - 0.5) * 0.12;
  const r = rr(); herd.setColorAt(i, new THREE.Color(r < 0.5 ? pal[0] : r < 0.75 ? pal[1] : r < 0.88 ? pal[2] : r < 0.95 ? pal[3] : r < 0.985 ? pal[4] : pal[5]));
}
herd.geometry.setAttribute('aPh', new THREE.InstancedBufferAttribute(phA, 1)); scene.add(herd);
const blob = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a1208, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), NB + 2); blob.frustumCulled = false; scene.add(blob);

// ---- GLB ----
type Hero = { group: THREE.Group; set: (sg: number) => void };
function makeBull(gold: boolean, off: number): Hero {
  const { cache, prep, fit, clip } = _internals(); const { root, bones, clips } = prep(cache.bull, 'bull');
  if (gold) root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; (Array.isArray(m.material) ? m.material : [m.material]).forEach((s) => { const x = s as THREE.MeshStandardMaterial; if (x.name === 'Main') { x.color.setHex(0xf0b72f); x.emissive.setHex(0x4a2e00); x.roughness = 0.35; x.metalness = 0.55; } if (x.name === 'Main_Light') { x.color.setHex(0xffd36b); x.emissive.setHex(0x3a2400); x.metalness = 0.4; } }); });
  const g = new THREE.Group(); const inner = new THREE.Group(); g.add(inner); fit(inner, root, bones.Head, gold ? 4.8 : 3.9, 'z');
  const mixer = new THREE.AnimationMixer(root); mixer.clipAction(clip(clips, 'Gallop')!).play();
  return { group: g, set: (sg) => mixer.setTime(sg * 3.0 + off) };
}
const heroes: Hero[] = []; let gold: Hero, rider: ReturnType<typeof makeRider>;
const hatG = new THREE.Group(); { const m = new THREE.MeshLambertMaterial({ color: 0x7a4f2a }); const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 14), m); const top = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.3, 10), m); top.position.y = 0.17; hatG.add(brim, top); hatG.visible = false; scene.add(hatG); }
const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), new THREE.MeshLambertMaterial({ color: 0xe0c78e })); scene.add(rope);

// ---- poeira ----
const NP = 2600, DT_E = 0.0105, LIFE = 3.4;
const dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xd2b88c, transparent: true, opacity: 0.25, depthWrite: false, emissive: 0x6b5a3e }), NP); dust.frustumCulled = false; scene.add(dust);
const dPos = Array.from({ length: NP }, (_, j) => { const r = rng(1000 + j); return { back: r() * 150, lat: (r() - 0.5) * 14, rise: 3 + r() * 6, sz: 3 + r() * 3.5, rot: r() * 6, dr: (r() - 0.5) * 6 }; });

// ---- torcida ----
const NC = 420; const crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.28, 0.9, 3, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }), NC); crowd.frustumCulled = false;
const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshLambertMaterial({ color: 0xd9a574 }), NC); heads.frustumCulled = false;
const cInfo = Array.from({ length: NC }, (_, i) => { const r = rng(300 + i); const L0 = 880 + r() * 190; const side = (i % 2 || (L0 > 930 && L0 < 1075)) ? 1 : -1; return { L: L0, lat: side * (7.0 + r() * 2.0 + (r() < 0.2 ? 5.5 : 0)), ph: r() * 6.28 }; });
{ const sc = [0xe11d2e, 0x2563eb, 0xf59e0b, 0x16a34a, 0xffffff, 0x9333ea, 0xf472b6]; cInfo.forEach((c, i) => { const r = rng(900 + i); crowd.setColorAt(i, new THREE.Color(sc[(r() * sc.length) | 0])); }); }
scene.add(crowd, heads);
const arch = world.group.children.find((o) => o.type === 'Group' && Math.abs(o.position.z + TRACK_END) < 0.01 && o.position.x === 0);

// ---- câmera ----
type K = { a: number[]; l: number[]; fov: number };
type Shot = { t0: number; t1: number; kind: 'rel' | 'abs' | 'bull'; from: K; to: K };
const R2 = (a: number[], l: number[], fov: number): K => ({ a, l, fov });
// rel: [atrás do vaqueiro (m), lateral, altura]
const SHOTS: Shot[] = [
  { t0: 0, t1: 2.7, kind: 'rel', from: R2([-30, 1.4, 2.3], [0, 0, 2.2], 60), to: R2([-20, 1.6, 2.1], [0, 0, 2.2], 58) },
  { t0: 2.7, t1: 4.45, kind: 'rel', from: R2([26, 12, 16], [-6, 0, 1], 60), to: R2([30, 14, 20], [-4, 0, 1], 60) },
  { t0: 4.45, t1: 7.3, kind: 'rel', from: R2([70, -26, 6], [70, 0, 2.5], 62), to: R2([110, -24, 5], [110, 0, 2.5], 60) },
  { t0: 7.3, t1: 9.2, kind: 'rel', from: R2([-4.8, 3.4, 2.1], [0, 0, 1.9], 50), to: R2([-3.4, 2.4, 2.0], [0, 0, 1.9], 44) },
  { t0: 9.2, t1: 12.5, kind: 'rel', from: R2([2, 9.5, 2.6], [0, 0, 2.0], 56), to: R2([-1, 8, 2.4], [0, 0, 2.0], 52) },
  { t0: 12.5, t1: 14.8, kind: 'rel', from: R2([6.5, 1.8, 2.0], [-18, 0, 2.2], 58), to: R2([5, 1.4, 2.1], [-18, 0, 2.2], 54) },
  { t0: 14.8, t1: 18.7, kind: 'rel', from: R2([-4, -17, 6], [0, 0, 1.5], 64), to: R2([3, -15, 4.5], [-2, 0, 1.5], 60) },
  { t0: 18.7, t1: 21.65, kind: 'rel', from: R2([5.5, 1.3, 3.2], [-6, 0, 2.2], 62), to: R2([4.2, 0.9, 2.9], [-8, 0, 2.2], 56) },
  { t0: 21.65, t1: 23.7, kind: 'rel', from: R2([-34, 3.5, 2.6], [0, 0, 2.0], 66), to: R2([-22, 3.0, 2.4], [0, 0, 2.0], 62) },
  { t0: 23.7, t1: 26.0, kind: 'abs', from: R2([-14, 4.2, -976], [0, 2.8, -996], 60), to: R2([-13, 3.6, -980], [0, 2.6, -996], 52) },
  { t0: 26.0, t1: 27.9, kind: 'abs', from: R2([-13, 2.8, -978], [0, 2.4, -994], 52), to: R2([-12, 2.6, -982], [0, 2.4, -993], 44) },
  { t0: 27.9, t1: 29.5, kind: 'bull', from: R2([-11, 2.8, -3], [0, 2.0, 0], 62), to: R2([-10, 2.6, -2], [0, 2.0, 0], 58) },
  { t0: 29.5, t1: 37, kind: 'rel', from: R2([24, 4, 5], [-18, 0, 5], 60), to: R2([30, 7, 7], [-18, 0, 5], 58) },
];
const _c = new THREE.Vector3(), _t = new THREE.Vector3();
const goldL = (t: number) => (t >= T_CHARGE ? Lgold0(T_STOP + 1) - V * (t - T_CHARGE) : Lgold0(t));
function aim(t: number) {
  const sh = SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];
  const k = sm(0, 1, (t - sh.t0) / (sh.t1 - sh.t0)); const mix = (a: number[], b: number[]) => a.map((v, i) => lerp(v, b[i], k));
  const a = mix(sh.from.a, sh.to.a), l = mix(sh.from.l, sh.to.l), fov = lerp(sh.from.fov, sh.to.fov, k); const Lr = Lrider(t);
  if (sh.kind === 'rel') { _c.set(a[1], a[2], -(Lr - a[0])); _t.set(l[1], l[2], -(Lr - l[0])); }
  else if (sh.kind === 'bull') { const gl = goldL(t); _c.set(a[0], a[1], -(gl + a[2])); _t.set(l[0], l[1], -gl); }
  else { _c.set(a[0], a[1], a[2]); _t.set(l[0], l[1], l[2]); }
  return fov;
}
const shakeA = (t: number) => 0.015 + 0.1 * sm(2, 7, t) + 0.14 * sm(12, 18, t) + 0.3 * sm(18.7, 21.4, t) * (1 - sm(23.1, 23.7, t)) + 0.55 * Math.exp(-Math.pow((t - T_STOP) / 0.25, 2)) + 0.15 * Math.exp(-Math.pow((t - T_CHARGE - 0.6) / 0.5, 2));

// ---- legenda e overlays ----
const wl = WORDS as [string, number, number][];
const groups: [string, number, number][][] = []; { let cur: [string, number, number][] = []; for (const w of wl) { cur.push(w); if (cur.length >= 4 || (/[.,?!]$/.test(w[0]) && cur.length >= 2)) { groups.push(cur); cur = []; } } if (cur.length) groups.push(cur); }
const $ = (id: string) => document.getElementById(id)!;
const elCap = $('cap'), elTag = $('tag'), elCount = $('count'), elCn = $('cn'), elBig = $('big'), elCta = $('cta'), elFlash = $('flash');
let lastCap = '';
function caption(t: number) {
  const g = groups.find((gg) => t >= gg[0][1] - 0.05 && t < gg[gg.length - 1][2] + 0.28);
  if (!g) { if (lastCap) { elCap.innerHTML = ''; lastCap = ''; } return; }
  let act = 0; g.forEach((w, i) => { if (t >= w[1]) act = i; });
  const html = '<span class="pill">' + g.map((w, i) => `<span class="${i === act ? 'a' : 'w'}">${w[0]}</span>`).join(' ') + '</span>';
  if (html !== lastCap) { elCap.innerHTML = html; lastCap = html; }
}
const pop = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k < 1 ? 1 + 0.35 * Math.sin(k * Math.PI) * (1 - k) - 0.4 * (1 - k) : 1; };
const TM: [number, number][] = [[4.2, 0], [9.22, 5], [12.5, 10], [18.76, 15], [21.64, 20]];
function timer(t: number) { if (t <= TM[0][0]) return 0; for (let i = 1; i < TM.length; i++) if (t <= TM[i][0]) return lerp(TM[i - 1][1], TM[i][1], (t - TM[i - 1][0]) / (TM[i][0] - TM[i - 1][0])); return 20; }
function overlays(t: number) {
  elTag.style.opacity = String(sm(0.1, 0.3, t) * (1 - sm(29.3, 29.6, t)));
  const v = timer(t); elCn.textContent = v.toFixed(1).replace('.', ',') + ' s'; elCn.style.color = v >= 15 ? '#ff4d4d' : '#fff';
  elCount.style.opacity = String(sm(4.3, 4.5, t) * (1 - sm(29.3, 29.6, t))); elCount.style.top = '260px';
  let big = '', bk = 0, bo = 1;
  if (t >= 0.15 && t < 2.6) { big = `BOI DOURADO<br>NÃO PAROU`; bk = (t - 0.15) / 0.3; bo = 1 - sm(2.3, 2.6, t); }
  else if (t >= 14.9 && t < 17.9) { big = `SE SOLTAR,<br>CAI NO LAGO`; bk = (t - 14.9) / 0.3; bo = 1 - sm(17.5, 17.9, t); }
  else if (t >= 21.7 && t < 23.4) { big = `20 SEGUNDOS!`; bk = (t - 21.7) / 0.25; bo = 1 - sm(23.1, 23.4, t); }
  elBig.style.top = '620px'; elBig.innerHTML = big; elBig.style.opacity = String(big ? bo : 0); elBig.style.transform = `scale(${pop(bk)})`;
  const c = sm(29.7, 30.0, t);
  if (c > 0 && !elCta.innerHTML) elCta.innerHTML = `<div class="t">QUANTOS SEGUNDOS<br><i>TU AGUENTA?</i></div><div class="b">COMENTA TEU TEMPO</div><div class="p">JOGO NO LINK DA BIO</div>`;
  elCta.style.opacity = String(c); elCta.style.transform = `scale(${0.94 + 0.06 * c})`;
  let fl = 0; for (const s of SHOTS) fl = Math.max(fl, 0.45 * Math.exp(-Math.pow((t - s.t0) / 0.05, 2)) * (s.t0 > 0 ? 1 : 0));
  fl = Math.max(fl, 0.55 * Math.exp(-Math.pow((t - T_STOP) / 0.07, 2)));
  elFlash.style.opacity = String(fl);
}

// ---- quadro ----
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), P3 = new THREE.Vector3(), HID = new THREE.Matrix4().makeScale(0, 0, 0), _p = new THREE.Vector3();
let ready = false;
async function init() {
  if (!(await loadModels())) throw new Error('modelos');
  for (let i = 0; i < HERO; i++) { const h = makeBull(false, i * 0.37); scene.add(h.group); heroes.push(h); }
  gold = makeBull(true, 0); scene.add(gold.group); rider = makeRider(); scene.add(rider.group); ready = true;
}
const HAT_T = 10.6;
function render(t: number) {
  const Lr = Lrider(t), G = at(Gt, t); U.uT.value = G;
  const fov = aim(t); const A = shakeA(t);
  const sh = (f: number, ph: number) => Math.sin(t * f + ph) + 0.6 * Math.sin(t * f * 1.9 + ph * 2);
  _c.x += sh(23, 0) * A * 0.5; _c.y += sh(31, 1) * A * 0.4; _c.z += sh(27, 2) * A * 0.5;
  camera.fov = fov; camera.updateProjectionMatrix(); camera.position.copy(_c); camera.up.set(0, 1, 0); camera.lookAt(_t); camera.rotation.z += sh(19, 3) * A * 0.012;
  // rebanho atrás do vaqueiro
  for (let i = 0; i < NB; i++) {
    const L = Lr - back0[i]; const lat = lat0[i] + Math.sin(G * 1.3 + i) * 0.25;
    if (L < -255) { herd.setMatrixAt(i, HID); blob.setMatrixAt(i, HID); if (i < HERO) heroes[i].group.visible = false; continue; }
    P3.set(lat, 0, -L); Q.setFromAxisAngle(UP, yawJ[i]);
    if (i < HERO) { const h = heroes[i]; h.group.visible = true; h.group.position.set(P3.x, 0, P3.z); h.group.quaternion.copy(Q); h.set(G); herd.setMatrixAt(i, HID); }
    else herd.setMatrixAt(i, M4.compose(P3, Q, S3.set(1, 1, 1)));
    blob.setMatrixAt(i, M4.compose(P3.setY(0.07), Q, S3.set(0.95, 1, 2.1)));
  }
  herd.instanceMatrix.needsUpdate = true;
  // boi dourado
  const gl = goldL(t); const turn = sm(T_TURN, T_TURN + 1.3, t); const gy = Math.PI * turn;
  gold.group.position.set(0, 0, -gl); gold.group.rotation.y = gy; gold.set(G + 1.0 * Math.max(0, t - T_CHARGE) + 0.5 * turn);
  blob.setMatrixAt(NB, M4.compose(P3.set(0, 0.08, -gl), Q.setFromAxisAngle(UP, gy), S3.set(1.1, 1, 2.4)));
  // vaqueiro
  rider.group.position.set(0, 0, -Lr); rider.group.rotation.y = 0;
  const holding = t < T_STOP + 0.2; rider.update(G, 3.0, holding ? 0.3 : 0, holding ? 1 : 0.2);
  blob.setMatrixAt(NB + 1, M4.compose(P3.set(0, 0.08, -Lr), Q.identity(), S3.set(1.0, 1, 2.2))); blob.instanceMatrix.needsUpdate = true;
  // corda: da mão ao pescoço do boi
  rider.group.updateMatrixWorld(true); const hp = new THREE.Vector3(); rider.hand.getWorldPosition(hp);
  const neck = new THREE.Vector3(-Math.sin(gy) * 1.9, 2.1, -gl - Math.cos(gy) * 1.9);
  const d = neck.clone().sub(hp); const len = d.length(); rope.position.copy(hp).addScaledVector(d, 0.5); rope.scale.set(1, len, 1); rope.quaternion.setFromUnitVectors(UP, d.normalize()); rope.visible = t < T_CHARGE + 0.4;
  // chapéu voa
  rider.setHat(t < HAT_T);
  if (t >= HAT_T) { const tau = t - HAT_T; hatG.visible = true; const yy = Math.max(0.12, 2.1 + 6.5 * tau - 4.9 * tau * tau); hatG.position.set(1.2 * tau, yy, -(Lrider(HAT_T) + 27.6 * (1 - Math.exp(-1.7 * tau)))); hatG.rotation.set(tau * 5, tau * 9, yy > 0.2 ? tau * 3 : 0); } else hatG.visible = false;
  // torcida pula mais perto do fim
  const exc = 0.4 + 0.6 * sm(18, 22, t);
  for (let i = 0; i < NC; i++) { const c = cInfo[i]; const y = Math.abs(Math.sin(t * 8 * exc + c.ph)) * 0.45 * exc; _p.set(c.lat, 0.75 + y, -c.L); crowd.setMatrixAt(i, M4.compose(_p, Q.identity(), S3.set(1, 1, 1))); heads.setMatrixAt(i, M4.compose(_p.setY(1.95 + y), Q, S3.set(1, 1, 1))); }
  crowd.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
  // poeira
  const boost = 1 + 0.5 * sm(12, 19, t);
  for (let j = 0; j < NP; j++) {
    const te = -4 + j * DT_E; const age = t - te;
    if (te > T_STOP + 0.5 || age < 0 || age > LIFE) { dust.setMatrixAt(j, HID); continue; }
    const dd = dPos[j]; const k = age / LIFE; const L = Lrider(te) - dd.back * 0.8;
    if (L < -240) { dust.setMatrixAt(j, HID); continue; }
    _p.set(dd.lat * (1 + k * 0.6), 0.6 + dd.rise * k + k * dd.dr * 0.4, -L);
    const dc = _p.distanceTo(camera.position);
    const sz = dd.sz * 0.8 * (0.6 + 1.9 * Math.sqrt(k)) * boost * (1 - 0.25 * sm(0.75, 1, k)) * sm(14, 44, dc);
    dust.setMatrixAt(j, M4.compose(_p, Q.setFromAxisAngle(UP, dd.rot + k), S3.set(sz, sz * 0.7, sz)));
  }
  dust.instanceMatrix.needsUpdate = true;
  void arch;
  world.update(t, 1 / 30, _t.z);
  overlays(t); caption(t);
  renderer.render(scene, camera);
}
(window as any).R = async (t: number) => { if (!ready) await init(); render(t); return true; };
