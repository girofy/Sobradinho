// Parte 3: o boi dourado soltou da barragem. Cena = o mundo REAL da barragem do jogo (buildWorld). window.R(t) puro.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildWorld } from '../src/v2/barragem/world';
import { loadModels, _internals } from '../src/v2/laco/models';
import { makeRider } from './rider';
import TIMING from './timing_boi3.json';
import TIMING3 from './timing_boi3b.json';

const W = 1080, H = 1920;
const Q = new URLSearchParams(location.search);
const PR = parseFloat(Q.get('pr') || '1');
const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const c01 = (x: number) => Math.min(1, Math.max(0, x));
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
Math.random = rng(7);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(PR); renderer.setSize(W, H, false);
renderer.domElement.style.width = W + 'px'; renderer.domElement.style.height = H + 'px';
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('c')!.appendChild(renderer.domElement);
const scene = new THREE.Scene();
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5; pm.dispose(); }
const world = buildWorld(scene, (Q.get('q') as 'high' | 'low') || 'high', { faixas: false, renderer });
const camera = new THREE.PerspectiveCamera(60, W / H, 0.3, 9000);

// ============ movimento do boi (tabela pré-integrada, pura) ============
const DT = 1 / 240, TEND = 41, N = Math.ceil(TEND / DT) + 2;
const V_RUN = 24;
const vOf = (t: number) => {
  if (t < 13.2) return V_RUN;
  if (t < 14.5) return V_RUN * Math.pow(1 - (t - 13.2) / 1.3, 1.6);
  if (t < 17.7) return 0;
  if (t < 18.6) return 22 * sm(17.7, 18.6, t);
  if (t < 19.5) return 22;
  if (t < 20.6) return lerp(22, 3.4, sm(19.5, 20.6, t));
  if (t < 24.0) return 3.4;
  if (t < 24.8) return lerp(3.4, 19.5, sm(24.0, 24.8, t));
  if (t < 29.6) return 19.5;
  if (t < 30.55) return 19.5 * Math.pow(1 - (t - 29.6) / 0.95, 1.5);
  return 0;
};
const yawOf = (t: number) => {
  let y = 0;
  y += Math.PI * 0.86 * sm(16.1, 16.9, t) * (1 - sm(17.3, 17.9, t));            // olha pra trás, pro vaqueiro
  const trot = sm(20.6, 21.2, t) * (1 - sm(23.4, 24.2, t));
  y += trot * 0.5 * Math.sin((t - 20.6) * 1.35);                                   // procurando alguém
  y += -Math.PI / 2 * sm(31.15, 32.15, t);                                         // olha pra câmera
  return y;
};
const xOf = (t: number) => 2.4 * Math.sin((t - 20.6) * 0.9) * sm(20.6, 21.4, t) * (1 - sm(23.4, 24.3, t));
const LAND = [[13.2, 14.5], [29.6, 30.55]];
const IDLE_PH = 0.0, STRIDE = 6.6;
const TB = { s: new Float32Array(N), x: new Float32Array(N), yaw: new Float32Array(N), v: new Float32Array(N), ph: new Float32Array(N) };
{
  let s = 24 + V_RUN * (0 - 5.85), ph = 0, landK = -1, ph0 = 0, target = 0;
  for (let i = 0; i < N; i++) {
    const t = i * DT, v = vOf(t), yaw = yawOf(t);
    TB.s[i] = s; TB.x[i] = xOf(t); TB.yaw[i] = yaw; TB.v[i] = v;
    const k = LAND.findIndex(([a, b]) => t >= a && t < b);
    if (k >= 0) {
      const [a, b] = LAND[k];
      if (landK !== k) { landK = k; ph0 = ph; const raw = ph0 + (vOf(a) / STRIDE) * (b - a) / 2.2; target = Math.round(raw - IDLE_PH) + IDLE_PH; if (target < ph0 + 0.3) target += 1; }
      const u = c01((t - a) / (b - a)); ph = ph0 + (target - ph0) * u * (2 - u);
    } else if (!(t >= 14.5 && t < 17.7) && t < 30.55) ph += (v / STRIDE) * DT;
    TB.ph[i] = ph;
    s += v * Math.cos(yaw) * DT;
  }
}
const tb = (k: keyof typeof TB, t: number) => { const f = Math.min(N - 2, Math.max(0, t / DT)); const i = Math.floor(f); return lerp(TB[k][i], TB[k][i + 1], f - i); };
const bullS = (t: number) => tb('s', t);
const SB = bullS(31);           // onde ele para de vez
const S_STOP1 = bullS(15);      // onde para pro vaqueiro

// vaqueiro: galopa por trás, gira o laço, joga e erra
const RIDER_V = 28;
const riderS = (t: number) => (S_STOP1 - 15) + RIDER_V * (t - 17.2);
const riderG = (t: number) => (t - 15) * 0.7 + 3;      // relógio da passada (1 = 5 passadas)

// ============ boi dourado ============
function makeBull() {
  const { cache, prep, fit, clip } = _internals(); const { root, bones, clips } = prep(cache.bull, 'bull');
  root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; (Array.isArray(m.material) ? m.material : [m.material]).forEach((s) => { const x = s as THREE.MeshStandardMaterial; if (x.name === 'Main') { x.color.setHex(0xf0b72f); x.emissive.setHex(0x4a2e00); x.roughness = 0.35; x.metalness = 0.55; } if (x.name === 'Main_Light') { x.color.setHex(0xffd36b); x.emissive.setHex(0x3a2400); x.metalness = 0.4; } }); });
  const g = new THREE.Group(); const inner = new THREE.Group(); g.add(inner); fit(inner, root, bones.Head, 4.8, 'z');
  const mixer = new THREE.AnimationMixer(root); mixer.clipAction(clip(clips, 'Gallop')!).play();
  return { group: g, inner, set: (ph: number) => mixer.setTime(ph * 0.6) };
}
let gold: ReturnType<typeof makeBull>, rider: ReturnType<typeof makeRider>;

// ============ gente da barragem ============
type Person = { group: THREE.Group; mixer: THREE.AnimationMixer; dur: number; bones: Record<string, THREE.Bone> };
function makePerson(anim: string, col: { jacket: number; top: number; hat: number; pants?: number }): Person {
  const { cache, prep, fit, clip } = _internals(); const { root, bones, clips } = prep(cache.cowboy, 'cowboy');
  root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const arr = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]; arr.forEach((x) => { if (x.name === 'Jacket') x.color.setHex(col.jacket); if (x.name === 'Top') x.color.setHex(col.top); if (x.name === 'HatBrown' || x.name === 'HatLightBrown') x.color.setHex(col.hat); if (x.name === 'Pants' && col.pants) x.color.setHex(col.pants); }); });
  const g = new THREE.Group(); const inner = new THREE.Group(); g.add(inner); fit(inner, root, bones.Head, 1.78, 'y');
  const c = clip(clips, anim)!; const mixer = new THREE.AnimationMixer(root); mixer.clipAction(c).play();
  scene.add(g); return { group: g, mixer, dur: c.duration, bones };
}
let runners: Person[] = [], phoneGuy: Person, chairGuy: Person;
const chair = new THREE.Group();
{ const m = new THREE.MeshLambertMaterial({ color: 0xc92a2a }); const b = (w: number, h: number, d: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; chair.add(o); }; b(0.55, 0.06, 0.55, 0, 0.45, 0); b(0.55, 0.55, 0.05, 0, 0.75, 0.27); [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]].forEach(([x, z]) => b(0.05, 0.45, 0.05, x, 0.22, z)); scene.add(chair); }
const phoneMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.17, 0.012), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x3b8bff, emissiveIntensity: 1.1 }));

// lasso arremessado
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 36), new THREE.MeshLambertMaterial({ color: 0xe0c78e })); scene.add(ring);
const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), new THREE.MeshLambertMaterial({ color: 0xe0c78e })); scene.add(rope);

// torcida (capsulas) nas calçadas da barragem
const NC = 150; const _cy = new THREE.Vector3(0, 1, 0);
const pinta = (g: THREE.BufferGeometry, r: number, v: number, b: number) => { const q = g.index ? g.toNonIndexed() : g; const n = q.attributes.position.count; q.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, k) => [r, v, b][k % 3]), 3)); return q; };
const membro = (r: number, a: [number, number, number], b: [number, number, number]) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); const g = new THREE.CapsuleGeometry(r, d.length(), 4, 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g; };
// corpo: camisa (cor de cada um), calça e sapato; origem no meio do corpo, frente pra -z
const tronco = new THREE.CapsuleGeometry(0.17, 0.32, 6, 14); tronco.scale(1.12, 1, 0.72); tronco.translate(0, 0.36, 0);
const corpoG = mergeGeometries([pinta(tronco, 1, 1, 1), pinta(membro(0.075, [-0.2, 0.56, 0], [-0.3, 0.72, -0.04]), 1, 1, 1), pinta(membro(0.075, [0.2, 0.56, 0], [0.32, 0.46, -0.1]), 1, 1, 1), pinta(membro(0.088, [-0.09, 0.06, 0], [-0.12, -0.62, 0.02]), 0.10, 0.13, 0.22), pinta(membro(0.088, [0.09, 0.06, 0], [0.13, -0.62, -0.03]), 0.10, 0.13, 0.22), pinta(membro(0.06, [-0.12, -0.70, 0.04], [-0.12, -0.70, -0.13]), 0.05, 0.05, 0.05), pinta(membro(0.06, [0.13, -0.70, 0], [0.13, -0.70, -0.17]), 0.05, 0.05, 0.05)])!;
const cab = new THREE.SphereGeometry(0.115, 18, 14); cab.scale(0.92, 1.12, 1); cab.translate(0, -0.04, 0); const cabelo = new THREE.SphereGeometry(0.126, 18, 12, 0, 6.29, 0, 1.75); cabelo.rotateX(0.55); cabelo.translate(0, -0.015, 0.018);
const peleG = mergeGeometries([pinta(cab, 1, 1, 1), pinta(cabelo, 0.06, 0.04, 0.03), pinta(membro(0.05, [0, -0.28, 0], [0, -0.16, 0]), 1, 1, 1), pinta(membro(0.042, [-0.31, -0.23, -0.05], [-0.27, 0.12, -0.12]), 1, 1, 1), pinta(membro(0.042, [0.33, -0.52, -0.12], [0.2, -0.36, -0.36]), 1, 1, 1)])!;
const crowd = new THREE.InstancedMesh(corpoG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, vertexColors: true }), NC); crowd.frustumCulled = false; crowd.castShadow = true;
const heads = new THREE.InstancedMesh(peleG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, vertexColors: true }), NC); heads.frustumCulled = false; heads.castShadow = true;
const cInfo = Array.from({ length: NC }, (_, i) => { const r = rng(300 + i); const s0 = 70 + r() * 270; return { s: s0, x: (i % 2 ? 1 : -1) * (6.9 + r() * 1.5), ph: r() * 6.28 }; });
{ const sc = [0xe11d2e, 0x2563eb, 0xf59e0b, 0x16a34a, 0xffffff, 0x9333ea, 0xf472b6]; cInfo.forEach((c, i) => { const r = rng(900 + i); crowd.setColorAt(i, new THREE.Color(sc[(r() * sc.length) | 0]).multiplyScalar(0.8)); heads.setColorAt(i, new THREE.Color([0x5a3622, 0x7d4e30, 0x9c6844, 0xb98058][(r() * 4) | 0])); }); }
scene.add(crowd, heads);

// poeira
const NP = 2600, DT_E = 0.0125, LIFE = 2.6;
const dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xd9c196, transparent: true, opacity: 0.26, depthWrite: false, emissive: 0x6b5a3e }), NP); dust.frustumCulled = false; scene.add(dust);
const dPos = Array.from({ length: NP }, (_, j) => { const r = rng(1000 + j); return { back: 1.2 + r() * 5, lat: (r() - 0.5) * 3.2, rise: 1.6 + r() * 3.4, sz: 0.7 + r() * 1.2, rot: r() * 6, dr: (r() - 0.5) * 3, burst: r() }; });

// ============ câmera ============
type K = { p: number[]; l: number[]; fov: number };
type Shot = { t0: number; t1: number; kind: 'rel' | 'abs' | 'relr'; from: K; to: K; orbit?: boolean };
const K_ = (p: number[], l: number[], fov: number): K => ({ p, l, fov });
const SHOTS: Shot[] = [
  { t0: 0.0, t1: 4.38, kind: 'rel', from: K_([3.4, 1.0, 15], [0, 2.0, 0], 54), to: K_([2.2, 1.4, 9], [0, 1.9, 0], 50) },
  { t0: 4.38, t1: 5.47, kind: 'rel', from: K_([-10.5, 1.5, 9], [0, 1.8, -1], 54), to: K_([-9.5, 1.8, 2.5], [0, 1.8, -2], 52) },
  { t0: 5.47, t1: 6.68, kind: 'abs', from: K_([-12, 2.2, 34], [16, 3.4, -24], 70), to: K_([-12, 2.4, 33], [20, 3.6, -28], 68) },
  { t0: 6.68, t1: 7.72, kind: 'rel', from: K_([3.8, 2.2, -13], [0, 1.8, 2], 56), to: K_([2.8, 2.4, -10], [0, 1.8, 2], 54) },
  { t0: 7.72, t1: 9.46, kind: 'abs', from: K_([3.6, 1.6, -136], [0, 6.5, -95], 58), to: K_([3.2, 1.6, -134], [0, 5.0, -104], 56) },
  { t0: 9.46, t1: 10.6, kind: 'abs', from: K_([1.8, 1.4, -142], [0, 1.4, -118], 58), to: K_([1.6, 1.3, -141], [0, 1.4, -120], 54) },
  { t0: 10.6, t1: 11.81, kind: 'abs', from: K_([-3.6, 1.5, -152], [7.2, 1.45, -160], 50), to: K_([-3.4, 1.5, -153], [7.2, 1.45, -160], 46) },
  { t0: 11.81, t1: 14.15, kind: 'abs', from: K_([4.6, 1.1, -184], [-7.2, 1.0, -190], 50), to: K_([4.4, 1.2, -185], [-7.2, 1.0, -190], 46) },
  { t0: 14.15, t1: 15.57, kind: 'rel', from: K_([7.0, 1.4, 9.5], [0, 1.9, -0.5], 48), to: K_([5.8, 1.6, 7.5], [0, 2.0, -0.5], 44) },
  { t0: 15.57, t1: 17.39, kind: 'relr', from: K_([2.4, 1.7, -8.5], [-1.6, 2.0, 0], 56), to: K_([1.8, 1.9, -6.0], [-1.2, 2.0, 4], 52) },
  { t0: 17.39, t1: 19.07, kind: 'rel', from: K_([6.4, 1.6, -8.5], [0, 1.7, -1], 54), to: K_([5.8, 1.9, -6], [0, 1.7, -3], 52) },
  { t0: 19.07, t1: 19.96, kind: 'rel', from: K_([-9, 2.4, -12], [0, 1.6, 2], 56), to: K_([-8, 2.2, -8], [0, 1.6, 2], 54) },
  { t0: 19.96, t1: 20.32, kind: 'relr', from: K_([1.0, 1.7, 6.5], [0, 2.1, 0], 42), to: K_([0.8, 1.7, 5.5], [0, 2.1, 0], 38) },
  { t0: 20.32, t1: 22.4, kind: 'rel', from: K_([-6.2, 1.4, 6], [0, 1.7, 0], 48), to: K_([-5.0, 1.5, 4], [0, 1.7, 0], 44) },
  { t0: 22.4, t1: 24.33, kind: 'rel', from: K_([4.4, 1.3, 9], [0, 1.8, 0], 52), to: K_([3.4, 8.0, 7.5], [0, 1.0, 0], 54) },
  { t0: 24.33, t1: 26.0, kind: 'rel', from: K_([-5.6, 0.9, -7], [0, 1.6, 1], 56), to: K_([-6.4, 1.4, -2.5], [0, 1.6, 1], 56) },
  { t0: 26.0, t1: 27.2, kind: 'rel', from: K_([2.4, 1.0, 11], [0, 1.8, 0], 58), to: K_([1.6, 1.2, 8.5], [0, 1.8, 0], 54) },
  { t0: 27.2, t1: 29.6, kind: 'rel', from: K_([0, 1.6, 0], [0, 1.6, 0], 60), to: K_([0, 1.6, 0], [0, 1.6, 0], 60), orbit: true },
  { t0: 29.6, t1: 30.7, kind: 'abs', from: K_([8.8, 1.2, 0], [0, 1.5, 0], 52), to: K_([8.8, 1.3, 0], [0, 1.4, 0], 48) },
  { t0: 30.7, t1: 34.0, kind: 'abs', from: K_([8.4, 1.5, 0], [0, 2.0, 0], 44), to: K_([5.2, 1.9, 0], [0, 2.1, 0], 32) },
  { t0: 34.0, t1: 41, kind: 'abs', from: K_([5.2, 1.9, 0], [0, 2.1, 0], 32), to: K_([4.8, 1.9, 0], [0, 2.1, 0], 31) },
];
const _c = new THREE.Vector3(), _t = new THREE.Vector3();
function aim(t: number) {
  if (Q.get('cam')) { const c = Q.get('cam')!.split(',').map(Number); _c.set(c[0], c[1], c[2]); _t.set(c[3], c[4], c[5]); return c[6] || 50; }
  const sh = SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];
  const k = sm(0, 1, (t - sh.t0) / (sh.t1 - sh.t0)); const mix = (a: number[], b: number[]) => a.map((v, i) => lerp(v, b[i], k));
  let p = mix(sh.from.p, sh.to.p); const l = mix(sh.from.l, sh.to.l); const fov = lerp(sh.from.fov, sh.to.fov, k);
  const S = bullS(t), BX = tb('x', t);
  if (sh.orbit) { const a = lerp(0.35, 1.95, c01((t - sh.t0) / (sh.t1 - sh.t0))); _c.set(BX + Math.cos(a) * 9.5, 1.5 + 0.8 * Math.sin(a * 2), -(S + Math.sin(a) * 9.5)); _t.set(BX, 1.7, -S); return fov; }
  if (sh.kind === 'rel') { _c.set(BX + p[0], p[1], -(S + p[2])); _t.set(BX + l[0], l[1], -(S + l[2])); }
  else if (sh.kind === 'relr') { const R = riderS(t); _c.set(p[0], p[1], -(R + p[2])); _t.set(l[0], l[1], -(R + l[2])); }
  else if (sh.t0 >= 29.6) { // paradas finais: relativas ao ponto onde o boi para
    _c.set(p[0], p[1], -(SB + p[2])); _t.set(l[0], l[1], -(SB + l[2]));
    if (sh.t0 === 29.6) { _c.z = -(SB + 6.0); _c.x = 8.8; _t.z = -(SB - 7 + k * 6); }
  } else { _c.set(p[0], p[1], p[2]); _t.set(l[0], l[1], l[2]); }
  return fov;
}
const shakeA = (t: number) => 0.012 + 0.05 * sm(0, 4, t) + 0.5 * Math.exp(-Math.pow((t - 30.45) / 0.22, 2)) + 0.07 * sm(24.8, 26, t) * (1 - sm(29.5, 29.8, t));

// ============ tempo da voz nova -> tempo do roteiro (deformação suave, monótona) ============
let T_REAL = 0;
const KN: [number, number][] = [[0, 0]];
{ const A = TIMING3.phrases as Ph[], B = TIMING.phrases as Ph[];
  for (let i = 0; i < A.length; i++) for (const k of ['a'] as const) { const x = A[i][k], y = B[i][k]; if (x > KN[KN.length - 1][0] + 1e-3 && y >= KN[KN.length - 1][1]) KN.push([x, y]); }
  const L = KN[KN.length - 1]; KN.push([L[0] + 20, L[1] + 20]); }
const KM: number[] = (() => { const n = KN.length, h: number[] = [], d: number[] = []; for (let k = 0; k < n - 1; k++) { h.push(KN[k + 1][0] - KN[k][0]); d.push((KN[k + 1][1] - KN[k][1]) / h[k]); }
  const m = new Array(n).fill(0); m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let k = 1; k < n - 1; k++) { if (d[k - 1] * d[k] <= 0) m[k] = 0; else { const w1 = 2 * h[k] + h[k - 1], w2 = h[k] + 2 * h[k - 1]; m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]); } } return m; })();
function warp(t: number) { if (t <= 0) return t; let k = 0; while (k < KN.length - 2 && t > KN[k + 1][0]) k++; const [x0, y0] = KN[k], [x1, y1] = KN[k + 1]; const h = x1 - x0, u = (t - x0) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * KM[k] + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * h * KM[k + 1]; }
(window as any).WARP = warp;

// ============ overlays ============
const $ = (id: string) => document.getElementById(id)!;
const el = { hud: $('hud'), num: $('num'), tm: $('tm'), title: $('title'), cap: $('cap'), end: $('end'), dim: $('dim'), flash: $('flash'), brand: $('brand') };
const COUNT_AT: [number, number][] = [[6.0, 1], [8.85, 2], [12.5, 3], [18.5, 4], [25.96, 5], [27.4, 6], [28.4, 7], [29.2, 8]];
const TIMER: [number, number][] = [[1.06, 0], [5.18, 5], [7.44, 10], [15.11, 15], [25.65, 25], [30.0, 30]];
function timerAt(t: number) { if (t <= TIMER[0][0]) return 0; for (let i = 1; i < TIMER.length; i++) if (t <= TIMER[i][0]) return lerp(TIMER[i - 1][1], TIMER[i][1], (t - TIMER[i - 1][0]) / (TIMER[i][0] - TIMER[i - 1][0])); return TIMER[TIMER.length - 1][1]; }
type Ph = { text: string; a: number; b: number; words: { w: string; a: number; b: number }[] };
const WORDS: any[] = []; (TIMING3.phrases as Ph[]).forEach((p, pi) => { const chunks: any[] = []; for (let i = 0; i < p.words.length; i += 3) chunks.push(p.words.slice(i, i + 3)); p.words.forEach((w, wi) => WORDS.push({ ...w, pi, chunk: chunks[Math.floor(wi / 3)] })); });
let lastCap = '';
function setDom(t: number) {
  const pop = 1 + 0.22 * Math.exp(-t * 7) * Math.cos(t * 18);
  el.title.style.opacity = String(t < 0.95 ? c01(t / 0.05) : c01(1 - (t - 0.95) / 0.3)); el.title.style.transform = `scale(${pop})`;
  let n = 0; for (const [a, v] of COUNT_AT) if (t >= a) n = v;
  const pulse = COUNT_AT.reduce((m, [a]) => Math.max(m, t >= a && t < a + 0.5 ? 1 - (t - a) / 0.5 : 0), 0);
  el.num.textContent = String(n); el.num.style.transform = `scale(${1 + 0.35 * pulse})`;
  el.tm.textContent = `0:${String(Math.floor(timerAt(t))).padStart(2, '0')}`;
  el.hud.style.opacity = String(c01((t - 1.3) / 0.3) * (1 - c01((t - 33.7) / 0.4)));
  let cur: any = null; for (const w of WORDS) { if (T_REAL >= w.a && T_REAL < w.b + 0.12) cur = w; }
  let html = ''; if (cur) html = cur.chunk.map((x: any) => `<span class="${x.a === cur.a ? 'on' : ''}">${x.w.replace(/[,.?]/g, '')}</span>`).join('');
  const capOp = cur && t >= 1.0 && t < 39.3 ? 1 : 0;
  if (html !== lastCap) { el.cap.innerHTML = html; lastCap = html; } el.cap.style.opacity = String(capOp);
  const e = c01((t - 34.0) / 0.35); el.end.style.opacity = String(e); el.end.style.transform = `translateY(${(1 - e) * 40}px) scale(${1 + 0.04 * Math.sin(t * 5)})`;
  el.dim.style.opacity = String(0.42 * c01((t - 34.0) / 0.5));
  el.brand.style.opacity = String(c01((t - 34.3) / 0.5));
  let fl = t >= 30.45 && t < 30.75 ? 0.5 * Math.exp(-(t - 30.45) * 14) : 0;
  for (const s of SHOTS) if (s.t0 > 1) fl = Math.max(fl, 0.22 * Math.exp(-Math.pow((t - s.t0) / 0.04, 2)));
  el.flash.style.opacity = String(fl);
}

// ============ quadro ============
const M4 = new THREE.Matrix4(), Qn = new THREE.Quaternion(), S3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), P3 = new THREE.Vector3(), HID = new THREE.Matrix4().makeScale(0, 0, 0), _p = new THREE.Vector3();
const blob = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a1208, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 4); blob.frustumCulled = false; scene.add(blob);
async function init() {
  if (!(await loadModels())) throw new Error('modelos');
  gold = makeBull(); gold.group.traverse((o) => { o.castShadow = true; }); scene.add(gold.group);
  rider = makeRider(); scene.add(rider.group);
  const pal = [[0xb8336a, 0xfff, 0x6a4a2a], [0x2a9bd8, 0xfff, 0x8a5a2a], [0xe3b61f, 0xfff, 0x4a3a2a]];
  runners = pal.map(([j, tp, h]) => makePerson('Victory', { jacket: j, top: tp, hat: h }));
  phoneGuy = makePerson('Shoot_OneHanded', { jacket: 0x2f8f5a, top: 0xf0f0f0, hat: 0x3b2a1a });
  const fist = phoneGuy.bones['FistR'] ?? phoneGuy.bones['LowerArmR']; fist.add(phoneMesh); phoneMesh.scale.setScalar(1 / phoneGuy.group.children[0].children[0].scale.x); phoneMesh.position.set(0, 0.05, 0.05);
  chairGuy = makePerson('SitDown', { jacket: 0xd9531e, top: 0xffffff, hat: 0xc9a56a });
  (window as any).READY = true;
}
const SPAWN_R = [0, 4.2, 8.3];
function render(t: number) {
  const S = bullS(t), BX = tb('x', t), yaw = tb('yaw', t), v = tb('v', t), ph = tb('ph', t);
  // boi
  gold.group.position.set(BX, 0, -S); gold.group.rotation.y = yaw; gold.set(ph);
  const still = v < 0.5; gold.group.scale.set(1, still ? 1 + 0.012 * Math.sin(t * 3.2) : 1, 1);
  blob.setMatrixAt(0, M4.compose(P3.set(BX, 0.08, -S), Qn.setFromAxisAngle(UP, yaw), S3.set(1.1, 1, 2.5)));
  // vaqueiro
  const rv = t >= 14.6 && t < 22.5; rider.group.visible = rv;
  const R = riderS(t); rider.group.position.set(-1.6, 0, -R); rider.group.rotation.y = 0;
  const wind = t < 17.2 ? 1 : t < 17.7 ? 0.3 : 0; rider.update(riderG(t), 3.0, wind, wind > 0.5 ? 0.35 : 0.1);
  blob.setMatrixAt(1, rv ? M4.compose(P3.set(-1.6, 0.08, -R), Qn.identity(), S3.set(1.0, 1, 2.2)) : HID);
  // laço arremessado
  rider.group.updateMatrixWorld(true); const hp = new THREE.Vector3(); rider.hand.getWorldPosition(hp);
  if (t < 17.2 && rv) { ring.visible = false; rope.visible = false; }
  else if (t < 22) {
    const u = c01((t - 17.2) / 0.55); const tx = BX + 0.3, tz = -(S_STOP1 - 3.4);        // cai atrás do boi, curto
    const gx = lerp(hp.x, tx, u), gz = lerp(hp.z, tz, u), gy = lerp(hp.y, 0.06, u) + Math.sin(u * Math.PI) * 1.6;
    if (u < 1) { ring.visible = true; ring.position.set(gx, gy, gz); ring.rotation.set(Math.PI / 2 - 0.5 * (1 - u), t * 8, 0); ring.scale.setScalar(lerp(0.5, 2.0, u)); rope.visible = true; const d = new THREE.Vector3(gx, gy, gz).sub(hp); rope.position.copy(hp).addScaledVector(d, 0.5); rope.scale.set(1, d.length(), 1); rope.quaternion.setFromUnitVectors(UP, d.normalize()); }
    else { ring.visible = true; ring.position.set(tx, 0.06, tz); ring.rotation.set(Math.PI / 2, 0.4, 0); ring.scale.setScalar(2.0); rope.visible = false; }
  } else { ring.visible = false; rope.visible = false; }
  // gente
  const rS = [118, 118 + 3.6, 118 + 7.2];
  runners.forEach((r, i) => {
    const u = t - 9.3; const vis = t >= 9.0 && t < 11.9; r.group.visible = vis;
    const side = [-1.6, 1.8, -3.4][i], drift = c01(u / 1.4) * [0, 5.4, -1.2][i]; r.group.position.set(side + drift + Math.sin(u * 3 + i) * 0.1, Math.abs(Math.sin(u * 11 + i)) * 0.32, -(rS[i] + 8.4 * Math.max(0, u)));
    r.group.rotation.y = i === 1 ? -0.5 : 0; r.mixer.setTime(((u * 1.5 + i * 0.3) % 1) * r.dur * 0.9);
  });
  phoneGuy.group.visible = t >= 10.2 && t < 12.6; phoneGuy.group.position.set(7.4, 0, -160); phoneGuy.group.rotation.y = Math.PI / 2 + 0.15; phoneGuy.mixer.setTime(0.46 + 0.012 * Math.sin(t * 7));
  chairGuy.group.visible = chair.visible = t >= 11.2 && t < 15.5; chairGuy.group.position.set(-7.5, 0, -190); chairGuy.group.rotation.y = -Math.PI / 2; chairGuy.mixer.setTime(chairGuy.dur - 0.01); chair.position.set(-7.55, 0.02, -190.05); chair.rotation.y = -Math.PI / 2;
  // torcida
  const exc = 0.5 + 0.5 * sm(8, 12, t);
  for (let i = 0; i < NC; i++) { const c = cInfo[i]; const near = Math.exp(-Math.pow((S - c.s) / 20, 2)); const y = Math.abs(Math.sin(t * 8 * exc + c.ph)) * (0.04 + 0.15 * near); _p.set(c.x, 0.75 + y, -c.s); crowd.setMatrixAt(i, M4.compose(_p, Qn.setFromAxisAngle(_cy, (c.x > 0 ? 1 : -1) * (Math.PI / 2) + Math.sin(c.ph * 3) * 0.5), S3.setScalar(0.94 + 0.08 * Math.sin(c.ph * 5)))); heads.setMatrixAt(i, M4.compose(_p.setY(0.75 + y + 0.97 * S3.x), Qn, S3)); }
  crowd.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true; blob.instanceMatrix.needsUpdate = true;
  // câmera (precisa do alvo pra poeira e sombra)
  const fov = aim(t); const A = shakeA(t);
  const sh = (f: number, p: number) => Math.sin(t * f + p) + 0.6 * Math.sin(t * f * 1.9 + p * 2);
  _c.x += sh(23, 0) * A * 0.5; _c.y += sh(31, 1) * A * 0.4; _c.z += sh(27, 2) * A * 0.5;
  camera.fov = fov; camera.updateProjectionMatrix(); camera.position.copy(_c); camera.up.set(0, 1, 0); camera.lookAt(_t); camera.rotation.z += sh(19, 3) * A * 0.012;
  // poeira
  for (let j = 0; j < NP; j++) {
    const te = j * DT_E, age = t - te; if (age < 0 || age > LIFE || te > 31.5) { dust.setMatrixAt(j, HID); continue; }
    const ve = tb('v', te); const burst = te >= 29.9 && te <= 30.6; const dd = dPos[j];
    if (!burst && (ve < 5 || j % 2)) { dust.setMatrixAt(j, HID); continue; }
    if (burst && dd.burst > 0.55) { dust.setMatrixAt(j, HID); continue; }
    const k = age / LIFE; const Se = tb('s', te), Xe = tb('x', te);
    const sz = dd.sz * (0.6 + 1.5 * Math.sqrt(k)) * (burst ? 1.7 : 0.8 * c01(ve / 20)) * (1 - 0.55 * sm(0.55, 1, k));
    _p.set(Xe + dd.lat * (1 + k * 0.8) + (burst ? (dd.dr * k * 3) : 0), 0.4 + dd.rise * k * (burst ? 1.5 : 1) + k * dd.dr * 0.2, -(Se - dd.back * (burst ? 0.4 : 1) - (burst ? k * 5 : 0)));
    const dc = _p.distanceTo(camera.position); const vis = sm(2.5, 9, dc);
    dust.setMatrixAt(j, M4.compose(_p, Qn.setFromAxisAngle(UP, dd.rot + k), S3.set(sz * vis, sz * 0.7 * vis, sz * vis)));
  }
  dust.instanceMatrix.needsUpdate = true;
  world.update(t, 1 / 30, _t.z);
  setDom(t); renderer.render(scene, camera);
}
(window as any).R = (t: number) => { T_REAL = t; render(warp(t)); return true; };
(window as any).BOI = (t: number) => ({ s: bullS(t), v: tb('v', t), x: tb('x', t), yaw: tb('yaw', t) });
(window as any).SB = SB;
init().then(() => { if (Q.get('t')) { T_REAL = parseFloat(Q.get('t')!); render(warp(T_REAL)); } }).catch((e) => { console.error(e); });
